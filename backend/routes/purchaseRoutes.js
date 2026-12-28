import express from "express";
import crypto from "crypto";
import pool from "../config/db.js";

const router = express.Router();

const recentPurchases = new Map();
const IDEMPOTENCY_TTL_MS = 5 * 60 * 1000;

function cleanupRecentPurchases() {
  const now = Date.now();
  for (const [key, entry] of recentPurchases.entries()) {
    if (now - entry.createdAt > IDEMPOTENCY_TTL_MS) {
      recentPurchases.delete(key);
    }
  }
}

function sendError(res, status, message, extra = {}) {
  return res.status(status).json({ success: false, message, ...extra });
}

function parsePositiveInt(value) {
  const text = String(value ?? "").trim();
  if (!/^\d+$/.test(text)) return null;
  const num = Number(text);
  return Number.isSafeInteger(num) && num > 0 ? num : null;
}

function parseNonNegativeNumber(value) {
  if (value === undefined || value === null || typeof value === "boolean" || typeof value === "object") {
    return NaN;
  }
  const text = String(value).trim();
  if (text === "") return NaN;
  const num = Number(text);
  return Number.isFinite(num) && num >= 0 ? num : NaN;
}

function roundCurrency(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

function generatePurchaseNumber() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  const suffix = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `PO-${y}${m}${day}-${suffix}`;
}

// GET /api/purchases - list purchases with supplier info & line items
router.get("/", async (req, res) => {
  try {
    const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
    const status = typeof req.query.status === "string" ? req.query.status.trim().toLowerCase() : "";

    const where = [];
    const params = [];

    if (q) {
      const like = `%${q}%`;
      where.push("(p.purchase_number LIKE ? OR s.name LIKE ? OR s.company_name LIKE ?)");
      params.push(like, like, like);
    }
    if (["paid", "partial", "pending"].includes(status)) {
      where.push("p.status = ?");
      params.push(status);
    }

    const whereClause = where.length > 0 ? `WHERE ${where.join(" AND ")}` : "";
    const [rows] = await pool.query(
      `SELECT p.*, s.name AS supplier_name, s.company_name AS supplier_company, s.phone AS supplier_phone
       FROM purchases p
       LEFT JOIN suppliers s ON s.id = p.supplier_id
       ${whereClause}
       ORDER BY p.purchase_date DESC, p.id DESC
       LIMIT 100`,
      params
    );

    if (rows.length === 0) {
      return res.json({ success: true, count: 0, data: [] });
    }

    const purchaseIds = rows.map((r) => r.id);
    const placeholders = purchaseIds.map(() => "?").join(", ");
    const [itemRows] = await pool.query(
      `SELECT pi.*, pr.name AS product_name, pr.sku AS product_sku, pr.unit AS product_unit
       FROM purchase_items pi
       LEFT JOIN products pr ON pr.id = pi.product_id
       WHERE pi.purchase_id IN (${placeholders})
       ORDER BY pi.id ASC`,
      purchaseIds
    );

    const itemsByPurchaseId = new Map();
    for (const item of itemRows) {
      if (!itemsByPurchaseId.has(item.purchase_id)) {
        itemsByPurchaseId.set(item.purchase_id, []);
      }
      itemsByPurchaseId.get(item.purchase_id).push(item);
    }

    const [paymentRows] = await pool.query(
      `SELECT *
       FROM payments
       WHERE purchase_id IN (${placeholders})
       ORDER BY id ASC`,
      purchaseIds
    );

    const paymentsByPurchaseId = new Map();
    for (const payment of paymentRows) {
      if (!paymentsByPurchaseId.has(payment.purchase_id)) {
        paymentsByPurchaseId.set(payment.purchase_id, []);
      }
      paymentsByPurchaseId.get(payment.purchase_id).push(payment);
    }

    const enriched = rows.map((row) => ({
      ...row,
      items: itemsByPurchaseId.get(row.id) || [],
      payments: paymentsByPurchaseId.get(row.id) || [],
    }));

    res.json({ success: true, count: enriched.length, data: enriched });
  } catch (error) {
    console.error("Get purchases failed:", error.message);
    sendError(res, 500, "Failed to fetch purchases");
  }
});

// GET /api/purchases/:id - get one purchase with line items
router.get("/:id", async (req, res) => {
  const purchaseId = parsePositiveInt(req.params.id);
  if (!purchaseId) {
    return sendError(res, 400, "Purchase id must be a positive whole number");
  }

  try {
    const [rows] = await pool.query(
      `SELECT p.*, s.name AS supplier_name, s.company_name AS supplier_company, s.phone AS supplier_phone
       FROM purchases p
       LEFT JOIN suppliers s ON s.id = p.supplier_id
       WHERE p.id = ?`,
      [purchaseId]
    );
    if (rows.length === 0) {
      return sendError(res, 404, "Purchase not found");
    }

    const [items] = await pool.query(
      `SELECT pi.*, pr.name AS product_name, pr.sku AS product_sku, pr.unit AS product_unit
       FROM purchase_items pi
       LEFT JOIN products pr ON pr.id = pi.product_id
       WHERE pi.purchase_id = ?
       ORDER BY pi.id ASC`,
      [purchaseId]
    );

    const [payments] = await pool.query(
      `SELECT * FROM payments WHERE purchase_id = ? ORDER BY id ASC`,
      [purchaseId]
    );

    res.json({ success: true, data: { ...rows[0], items, payments } });
  } catch (error) {
    console.error("Get purchase failed:", error.message);
    sendError(res, 500, "Failed to fetch purchase details");
  }
});

// POST /api/purchases - transactional purchase creation + stock update + stock_movements
router.post("/", async (req, res) => {
  cleanupRecentPurchases();

  const input = req.body && typeof req.body === "object" && !Array.isArray(req.body) ? req.body : {};
  const errors = [];

  const supplierId = parsePositiveInt(input.supplier_id);
  if (!supplierId) {
    errors.push("supplier_id must be a positive whole number");
  }

  const rawItems = Array.isArray(input.items) ? input.items : [];
  if (rawItems.length === 0) {
    errors.push("items must be a non-empty array");
  }

  const normalizedItems = [];
  for (let i = 0; i < rawItems.length; i++) {
    const raw = rawItems[i] && typeof rawItems[i] === "object" ? rawItems[i] : {};
    const productId = parsePositiveInt(raw.product_id);
    const quantity = parsePositiveInt(raw.quantity);
    const unitCost = roundCurrency(parseNonNegativeNumber(raw.unit_cost));

    if (!productId) errors.push(`items[${i}].product_id must be a positive whole number`);
    if (!quantity) errors.push(`items[${i}].quantity must be a positive whole number`);
    if (Number.isNaN(unitCost) || unitCost < 0) {
      errors.push(`items[${i}].unit_cost must be a number 0 or greater`);
    }

    if (productId && quantity && !Number.isNaN(unitCost)) {
      normalizedItems.push({
        product_id: productId,
        quantity,
        unit_cost: unitCost,
        line_total: roundCurrency(quantity * unitCost),
      });
    }
  }

  const paymentMode = typeof input.payment_mode === "string"
    ? input.payment_mode.trim().toLowerCase()
    : "full";
  if (!["full", "partial", "due"].includes(paymentMode)) {
    errors.push("payment_mode must be one of: full, partial, due");
  }

  let requestedPaid = null;
  if (paymentMode === "partial") {
    requestedPaid = roundCurrency(parseNonNegativeNumber(input.amount_paid));
    if (Number.isNaN(requestedPaid) || requestedPaid <= 0) {
      errors.push("amount_paid must be greater than 0 for partial payment");
    }
  }

  const idempotencyKey =
    typeof input.idempotency_key === "string" && input.idempotency_key.trim() !== ""
      ? input.idempotency_key.trim().slice(0, 120)
      : null;

  if (errors.length > 0) {
    return sendError(res, 400, "Validation failed", { errors });
  }

  if (idempotencyKey && recentPurchases.has(idempotencyKey)) {
    const cached = recentPurchases.get(idempotencyKey);
    if (cached.inFlight) {
      return sendError(res, 409, "Purchase submission is already in progress.");
    }
    return res.status(200).json({ ...cached.payload, duplicate: true });
  }

  if (idempotencyKey) {
    recentPurchases.set(idempotencyKey, { inFlight: true, createdAt: Date.now() });
  }

  const sortedProductIds = [...new Set(normalizedItems.map((i) => i.product_id))].sort((a, b) => a - b);

  let connection;
  try {
    connection = await pool.getConnection();
    await connection.beginTransaction();

    const [supplierRows] = await connection.query(
      "SELECT id, name, company_name FROM suppliers WHERE id = ?",
      [supplierId]
    );
    if (supplierRows.length === 0) {
      await connection.rollback();
      if (idempotencyKey) recentPurchases.delete(idempotencyKey);
      return sendError(res, 400, `Supplier id ${supplierId} does not exist`);
    }

    const placeholders = sortedProductIds.map(() => "?").join(", ");
    const [lockedProducts] = await connection.query(
      `SELECT id, name, sku, unit, stock_quantity, cost_price
       FROM products
       WHERE id IN (${placeholders})
       ORDER BY id ASC
       FOR UPDATE`,
      sortedProductIds
    );
    const productMap = new Map(lockedProducts.map((p) => [p.id, p]));

    for (const pid of sortedProductIds) {
      if (!productMap.has(pid)) {
        await connection.rollback();
        if (idempotencyKey) recentPurchases.delete(idempotencyKey);
        return sendError(res, 404, `Product id ${pid} was not found`);
      }
    }

    const totalAmount = roundCurrency(
      normalizedItems.reduce((sum, item) => sum + item.line_total, 0)
    );

    let amountPaid = 0;
    if (paymentMode === "full") {
      amountPaid = totalAmount;
    } else if (paymentMode === "due") {
      amountPaid = 0;
    } else {
      if (requestedPaid >= totalAmount) {
        await connection.rollback();
        if (idempotencyKey) recentPurchases.delete(idempotencyKey);
        return sendError(
          res,
          400,
          `Partial paid amount (৳${requestedPaid}) must be less than total amount (৳${totalAmount})`
        );
      }
      amountPaid = requestedPaid;
    }

    const dueAmount = roundCurrency(Math.max(0, totalAmount - amountPaid));
    const status = dueAmount === 0 ? "paid" : amountPaid > 0 ? "partial" : "pending";
    const purchaseNumber = generatePurchaseNumber();

    const [purchaseResult] = await connection.query(
      `INSERT INTO purchases (supplier_id, purchase_number, total_amount, amount_paid, due_amount, status)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [supplierId, purchaseNumber, totalAmount, amountPaid, dueAmount, status]
    );
    const purchaseId = purchaseResult.insertId;

    for (const line of normalizedItems) {
      await connection.query(
        `INSERT INTO purchase_items (purchase_id, product_id, quantity, unit_cost, line_total)
         VALUES (?, ?, ?, ?, ?)`,
        [purchaseId, line.product_id, line.quantity, line.unit_cost, line.line_total]
      );

      await connection.query(
        `UPDATE products
         SET stock_quantity = stock_quantity + ?, cost_price = ?
         WHERE id = ?`,
        [line.quantity, line.unit_cost, line.product_id]
      );

      await connection.query(
        `INSERT INTO stock_movements
           (product_id, movement_type, quantity, reference_type, reference_id, note, user_id)
         VALUES (?, 'purchase', ?, 'purchase', ?, ?, NULL)`,
        [line.product_id, line.quantity, purchaseId, `Purchase (${purchaseNumber})`]
      );
    }

    if (amountPaid > 0) {
      await connection.query(
        `INSERT INTO payments
           (supplier_id, purchase_id, payment_type, amount, payment_method, reference_number)
         VALUES (?, ?, 'supplier_payment', ?, 'cash', ?)`,
        [supplierId, purchaseId, amountPaid, `Initial payment (${purchaseNumber})`]
      );
    }

    await connection.commit();

    const responsePayload = {
      success: true,
      message: `Purchase ${purchaseNumber} saved and stock updated successfully`,
      data: {
        id: purchaseId,
        purchase_number: purchaseNumber,
        supplier_id: supplierId,
        supplier_name: supplierRows[0].name,
        total_amount: totalAmount,
        amount_paid: amountPaid,
        due_amount: dueAmount,
        status,
        items: normalizedItems.map((line) => {
          const p = productMap.get(line.product_id);
          return {
            ...line,
            product_name: p?.name || "",
            product_sku: p?.sku || "",
            product_unit: p?.unit || "pcs",
          };
        }),
      },
    };

    if (idempotencyKey) {
      recentPurchases.set(idempotencyKey, {
        inFlight: false,
        createdAt: Date.now(),
        payload: responsePayload,
      });
    }

    return res.status(201).json(responsePayload);
  } catch (error) {
    if (connection) {
      try {
        await connection.rollback();
      } catch (rollbackError) {
        console.error("Purchase rollback failed:", rollbackError.message);
      }
    }
    if (idempotencyKey) recentPurchases.delete(idempotencyKey);
    console.error("Create purchase failed:", error.message);
    return sendError(res, 500, "Failed to save purchase");
  } finally {
    if (connection) connection.release();
  }
});

// POST /api/purchases/:id/payments - collect partial or full supplier payment for a purchase
const VALID_PAYMENT_METHODS = new Set(["cash", "bkash", "nagad", "card"]);

router.post("/:id/payments", async (req, res) => {
  const purchaseId = parsePositiveInt(req.params.id);
  if (!purchaseId) {
    return sendError(res, 400, "Purchase id must be a positive whole number");
  }

  const input = req.body && typeof req.body === "object" && !Array.isArray(req.body) ? req.body : {};
  const amount = roundCurrency(parseNonNegativeNumber(input.amount));
  const method = typeof input.payment_method === "string"
    ? input.payment_method.trim().toLowerCase()
    : "";
  const referenceNumber = typeof input.reference_number === "string" && input.reference_number.trim() !== ""
    ? input.reference_number.trim().slice(0, 100)
    : null;

  const errors = [];
  if (Number.isNaN(amount) || amount <= 0) {
    errors.push("amount must be a number greater than 0");
  }
  if (!VALID_PAYMENT_METHODS.has(method)) {
    errors.push("payment_method must be one of: cash, bkash, nagad, card");
  }
  if (errors.length > 0) {
    return sendError(res, 400, "Validation failed", { errors });
  }

  let connection;
  try {
    connection = await pool.getConnection();
    await connection.beginTransaction();

    const [rows] = await connection.query(
      "SELECT * FROM purchases WHERE id = ? FOR UPDATE",
      [purchaseId]
    );
    if (rows.length === 0) {
      await connection.rollback();
      return sendError(res, 404, "Purchase not found");
    }

    const purchase = rows[0];
    const totalAmount = roundCurrency(purchase.total_amount);
    const currentPaid = roundCurrency(purchase.amount_paid);
    const currentDue = roundCurrency(purchase.due_amount);

    if (currentDue <= 0) {
      await connection.rollback();
      return sendError(res, 400, "This purchase is already fully paid");
    }
    if (amount > currentDue) {
      await connection.rollback();
      return sendError(
        res,
        400,
        `Payment amount (৳${amount}) cannot exceed remaining due (৳${currentDue})`
      );
    }

    const [payResult] = await connection.query(
      `INSERT INTO payments
         (supplier_id, purchase_id, payment_type, amount, payment_method, reference_number)
       VALUES (?, ?, 'supplier_payment', ?, ?, ?)`,
      [purchase.supplier_id, purchaseId, amount, method, referenceNumber]
    );

    const newAmountPaid = roundCurrency(currentPaid + amount);
    const newDueAmount = roundCurrency(Math.max(0, totalAmount - newAmountPaid));
    const newStatus = newDueAmount === 0 ? "paid" : "partial";

    await connection.query(
      `UPDATE purchases
       SET amount_paid = ?, due_amount = ?, status = ?
       WHERE id = ?`,
      [newAmountPaid, newDueAmount, newStatus, purchaseId]
    );

    await connection.commit();

    return res.status(201).json({
      success: true,
      message: `Supplier payment of ৳${amount} recorded for ${purchase.purchase_number}`,
      data: {
        payment: {
          id: payResult.insertId,
          supplier_id: purchase.supplier_id,
          purchase_id: purchaseId,
          payment_type: "supplier_payment",
          amount,
          payment_method: method,
          reference_number: referenceNumber,
          payment_date: new Date().toISOString(),
        },
        purchase: {
          ...purchase,
          amount_paid: newAmountPaid,
          due_amount: newDueAmount,
          status: newStatus,
        },
      },
    });
  } catch (error) {
    if (connection) {
      try {
        await connection.rollback();
      } catch (rollbackError) {
        console.error("Supplier payment rollback failed:", rollbackError.message);
      }
    }
    console.error("Supplier payment failed:", error.message);
    return sendError(res, 500, "Failed to record supplier payment");
  } finally {
    if (connection) connection.release();
  }
});

// GET /api/purchases/ledger/:supplierId - supplier ledger summary & purchase-wise history
router.get("/ledger/:supplierId", async (req, res) => {
  const supplierId = parsePositiveInt(req.params.supplierId);
  if (!supplierId) {
    return sendError(res, 400, "Supplier id must be a positive whole number");
  }

  try {
    const [supplierRows] = await pool.query(
      "SELECT id, name, company_name, phone, email, address FROM suppliers WHERE id = ?",
      [supplierId]
    );
    if (supplierRows.length === 0) {
      return sendError(res, 404, "Supplier not found");
    }

    const [purchaseRows] = await pool.query(
      `SELECT * FROM purchases WHERE supplier_id = ? ORDER BY purchase_date DESC, id DESC`,
      [supplierId]
    );

    const totalAmount = roundCurrency(
      purchaseRows.reduce((sum, p) => sum + Number(p.total_amount ?? 0), 0)
    );
    const totalPaid = roundCurrency(
      purchaseRows.reduce((sum, p) => sum + Number(p.amount_paid ?? 0), 0)
    );
    const totalDue = roundCurrency(
      purchaseRows.reduce((sum, p) => sum + Number(p.due_amount ?? 0), 0)
    );

    res.json({
      success: true,
      data: {
        supplier: supplierRows[0],
        summary: {
          total_purchases: purchaseRows.length,
          total_amount: totalAmount,
          total_paid: totalPaid,
          total_due: totalDue,
        },
        purchases: purchaseRows,
      },
    });
  } catch (error) {
    console.error("Get supplier ledger failed:", error.message);
    sendError(res, 500, "Failed to fetch supplier ledger");
  }
});

export default router;
