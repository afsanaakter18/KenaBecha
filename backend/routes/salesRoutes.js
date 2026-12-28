import express from "express";
import crypto from "crypto";
import pool from "../config/db.js";

const router = express.Router();

const VALID_PAYMENT_METHODS = new Set(["cash", "bkash", "nagad", "card", "baki"]);
const PAID_RECORD_METHODS = new Set(["cash", "bkash", "nagad", "card"]);

// In-memory idempotency cache (5-minute TTL) to prevent duplicate checkout submissions
const recentCheckouts = new Map();
const IDEMPOTENCY_TTL_MS = 5 * 60 * 1000;

function cleanupRecentCheckouts() {
  const now = Date.now();
  for (const [key, entry] of recentCheckouts.entries()) {
    if (now - entry.createdAt > IDEMPOTENCY_TTL_MS) {
      recentCheckouts.delete(key);
    }
  }
}

function sendError(res, status, message, extra = {}) {
  return res.status(status).json({ success: false, message, ...extra });
}

function isBlank(value) {
  return value === undefined || value === null || (typeof value === "string" && value.trim() === "");
}

function parsePositiveInt(value) {
  if (typeof value === "boolean" || typeof value === "object" || value === null || value === undefined) {
    return null;
  }
  const text = String(value).trim();
  if (!/^\d+$/.test(text)) return null;
  const num = Number(text);
  return Number.isSafeInteger(num) && num > 0 ? num : null;
}

function parseNonNegativeNumber(value) {
  if (typeof value === "boolean" || typeof value === "object" || value === null || value === undefined) {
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

function generateInvoiceNumber() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  const suffix = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `KB-${y}${m}${day}-${suffix}`;
}

/**
 * Validate checkout request body before starting a DB transaction.
 */
function validateCheckoutPayload(body) {
  const input = body && typeof body === "object" && !Array.isArray(body) ? body : {};
  const errors = [];

  if (!Array.isArray(input.items) || input.items.length === 0) {
    errors.push("items must be a non-empty array");
  }

  const normalizedItems = [];
  if (Array.isArray(input.items)) {
    for (let i = 0; i < input.items.length; i++) {
      const raw = input.items[i] && typeof input.items[i] === "object" ? input.items[i] : {};
      const productId = parsePositiveInt(raw.product_id ?? raw.id);
      const quantity = parsePositiveInt(raw.quantity ?? raw.qty);

      if (productId === null) {
        errors.push(`items[${i}].product_id must be a positive whole number`);
      }
      if (quantity === null) {
        errors.push(`items[${i}].quantity must be a positive whole number`);
      }

      let unitPrice = null;
      if (!isBlank(raw.unit_price ?? raw.sellingPrice)) {
        const parsedPrice = parseNonNegativeNumber(raw.unit_price ?? raw.sellingPrice);
        if (Number.isNaN(parsedPrice)) {
          errors.push(`items[${i}].unit_price must be a number 0 or greater`);
        } else {
          unitPrice = roundCurrency(parsedPrice);
        }
      }

      let itemDiscount = 0;
      if (!isBlank(raw.discount)) {
        const parsedItemDiscount = parseNonNegativeNumber(raw.discount);
        if (Number.isNaN(parsedItemDiscount)) {
          errors.push(`items[${i}].discount must be a number 0 or greater`);
        } else {
          itemDiscount = roundCurrency(parsedItemDiscount);
        }
      }

      if (productId !== null && quantity !== null) {
        normalizedItems.push({
          product_id: productId,
          quantity,
          unit_price: unitPrice,
          discount: itemDiscount,
        });
      }
    }
  }

  const rawMethod = typeof input.payment_method === "string"
    ? input.payment_method.trim().toLowerCase()
    : "";
  if (!VALID_PAYMENT_METHODS.has(rawMethod)) {
    errors.push("payment_method must be one of: cash, bkash, nagad, card, baki");
  }

  let discountPercent = null;
  if (!isBlank(input.discount_percent)) {
    const parsedPct = parseNonNegativeNumber(input.discount_percent);
    if (Number.isNaN(parsedPct) || parsedPct > 100) {
      errors.push("discount_percent must be between 0 and 100");
    } else {
      discountPercent = parsedPct;
    }
  }

  let explicitDiscount = null;
  if (!isBlank(input.discount)) {
    const parsedDisc = parseNonNegativeNumber(input.discount);
    if (Number.isNaN(parsedDisc)) {
      errors.push("discount must be a number 0 or greater");
    } else {
      explicitDiscount = roundCurrency(parsedDisc);
    }
  }

  let tenderedAmount = null;
  if (!isBlank(input.tendered_amount ?? input.amount_paid)) {
    const parsedTendered = parseNonNegativeNumber(input.tendered_amount ?? input.amount_paid);
    if (Number.isNaN(parsedTendered)) {
      errors.push("tendered_amount must be a number 0 or greater");
    } else {
      tenderedAmount = roundCurrency(parsedTendered);
    }
  }

  let customerId = null;
  if (!isBlank(input.customer_id)) {
    customerId = parsePositiveInt(input.customer_id);
    if (customerId === null) {
      errors.push("customer_id must be a positive whole number when provided");
    }
  }

  let userId = null;
  if (!isBlank(input.user_id)) {
    userId = parsePositiveInt(input.user_id);
    if (userId === null) {
      errors.push("user_id must be a positive whole number when provided");
    }
  }

  let referenceNumber = null;
  if (!isBlank(input.reference_number)) {
    const refText = String(input.reference_number).trim();
    if (refText.length > 100) {
      errors.push("reference_number must be 100 characters or fewer");
    } else {
      referenceNumber = refText;
    }
  }

  const customerName = !isBlank(input.customer_name)
    ? String(input.customer_name).trim().slice(0, 150)
    : "Walk-in Customer";

  const idempotencyKey = !isBlank(input.idempotency_key)
    ? String(input.idempotency_key).trim().slice(0, 120)
    : null;

  const rawInitialMethod = typeof input.initial_payment_method === "string"
    ? input.initial_payment_method.trim().toLowerCase()
    : "";
  let initialPaymentMethod = null;
  if (rawInitialMethod !== "") {
    if (!PAID_RECORD_METHODS.has(rawInitialMethod)) {
      errors.push("initial_payment_method must be one of: cash, bkash, nagad, card");
    } else {
      initialPaymentMethod = rawInitialMethod;
    }
  }

  return {
    errors,
    data: {
      items: normalizedItems,
      payment_method: rawMethod,
      initial_payment_method: initialPaymentMethod,
      discount_percent: discountPercent,
      explicit_discount: explicitDiscount,
      tendered_amount: tenderedAmount,
      customer_id: customerId,
      customer_name: customerName,
      user_id: userId,
      reference_number: referenceNumber,
      idempotency_key: idempotencyKey,
    },
  };
}

// GET /api/sales - list sales summaries with line items and customer info
router.get("/", async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT s.*, c.name AS customer_name, c.phone AS customer_phone, c.address AS customer_address,
              u.name AS user_name
       FROM sales s
       LEFT JOIN customers c ON c.id = s.customer_id
       LEFT JOIN users u ON u.id = s.user_id
       ORDER BY s.sale_date DESC, s.id DESC
       LIMIT 100`
    );

    if (rows.length === 0) {
      return res.json({ success: true, count: 0, data: [] });
    }

    const saleIds = rows.map((r) => r.id);
    const placeholders = saleIds.map(() => "?").join(", ");
    const [itemRows] = await pool.query(
      `SELECT si.*, p.sku AS product_sku, p.unit AS product_unit
       FROM sale_items si
       LEFT JOIN products p ON p.id = si.product_id
       WHERE si.sale_id IN (${placeholders})
       ORDER BY si.id ASC`,
      saleIds
    );

    const itemsBySaleId = new Map();
    for (const item of itemRows) {
      if (!itemsBySaleId.has(item.sale_id)) {
        itemsBySaleId.set(item.sale_id, []);
      }
      itemsBySaleId.get(item.sale_id).push(item);
    }

    const [paymentRows] = await pool.query(
      `SELECT *
       FROM payments
       WHERE sale_id IN (${placeholders})
       ORDER BY id ASC`,
      saleIds
    );

    const paymentsBySaleId = new Map();
    for (const payment of paymentRows) {
      if (!paymentsBySaleId.has(payment.sale_id)) {
        paymentsBySaleId.set(payment.sale_id, []);
      }
      paymentsBySaleId.get(payment.sale_id).push(payment);
    }

    const enriched = rows.map((row) => ({
      ...row,
      items: itemsBySaleId.get(row.id) || [],
      payments: paymentsBySaleId.get(row.id) || [],
    }));

    res.json({ success: true, count: enriched.length, data: enriched });
  } catch (error) {
    console.error("Get sales failed:", error.message);
    sendError(res, 500, "Failed to fetch sales");
  }
});

// GET /api/sales/:id - get one sale with line items and payments
router.get("/:id", async (req, res) => {
  const saleId = parsePositiveInt(req.params.id);
  if (!saleId) {
    return sendError(res, 400, "Sale id must be a positive whole number");
  }

  try {
    const [saleRows] = await pool.query(
      `SELECT s.*, c.name AS customer_name
       FROM sales s
       LEFT JOIN customers c ON c.id = s.customer_id
       WHERE s.id = ?`,
      [saleId]
    );
    if (saleRows.length === 0) {
      return sendError(res, 404, "Sale not found");
    }

    const [items] = await pool.query(
      `SELECT si.*, p.sku AS product_sku, p.unit AS product_unit
       FROM sale_items si
       LEFT JOIN products p ON p.id = si.product_id
       WHERE si.sale_id = ?
       ORDER BY si.id ASC`,
      [saleId]
    );

    const [payments] = await pool.query(
      `SELECT * FROM payments WHERE sale_id = ? ORDER BY id ASC`,
      [saleId]
    );

    res.json({
      success: true,
      data: {
        ...saleRows[0],
        items,
        payments,
      },
    });
  } catch (error) {
    console.error("Get sale failed:", error.message);
    sendError(res, 500, "Failed to fetch sale details");
  }
});

// POST /api/sales - transactional POS checkout
router.post("/", async (req, res) => {
  cleanupRecentCheckouts();

  const { errors, data } = validateCheckoutPayload(req.body);
  if (errors.length > 0) {
    return sendError(res, 400, "Validation failed", { errors });
  }

  // Prevent duplicate submission if same idempotency_key is in-flight or recently completed
  if (data.idempotency_key && recentCheckouts.has(data.idempotency_key)) {
    const cached = recentCheckouts.get(data.idempotency_key);
    if (cached.inFlight) {
      return sendError(res, 409, "Checkout is already in progress for this ticket.");
    }
    return res.status(200).json({
      ...cached.payload,
      duplicate: true,
    });
  }

  if (data.idempotency_key) {
    recentCheckouts.set(data.idempotency_key, { inFlight: true, createdAt: Date.now() });
  }

  // Aggregate quantities by product_id so repeated product rows cannot bypass stock checks
  const aggregatedQtyById = new Map();
  for (const item of data.items) {
    aggregatedQtyById.set(
      item.product_id,
      (aggregatedQtyById.get(item.product_id) || 0) + item.quantity
    );
  }
  const sortedProductIds = [...aggregatedQtyById.keys()].sort((a, b) => a - b);

  let connection;
  try {
    connection = await pool.getConnection();
    await connection.beginTransaction();

    // Validate optional customer_id & user_id references inside transaction
    let resolvedCustomerName = data.customer_name;
    if (data.customer_id !== null) {
      const [custRows] = await connection.query(
        "SELECT id, name FROM customers WHERE id = ?",
        [data.customer_id]
      );
      if (custRows.length === 0) {
        await connection.rollback();
        if (data.idempotency_key) recentCheckouts.delete(data.idempotency_key);
        return sendError(res, 400, `Customer id ${data.customer_id} does not exist`);
      }
      resolvedCustomerName = custRows[0].name;
    }

    if (data.user_id !== null) {
      const [userRows] = await connection.query(
        "SELECT id FROM users WHERE id = ? AND is_active = 1",
        [data.user_id]
      );
      if (userRows.length === 0) {
        await connection.rollback();
        if (data.idempotency_key) recentCheckouts.delete(data.idempotency_key);
        return sendError(res, 400, `Active user id ${data.user_id} does not exist`);
      }
    }

    // Lock product rows in ascending ID order to avoid deadlocks and prevent negative stock
    const placeholders = sortedProductIds.map(() => "?").join(", ");
    const [lockedProducts] = await connection.query(
      `SELECT id, name, sku, unit, cost_price, selling_price, stock_quantity, is_active
       FROM products
       WHERE id IN (${placeholders})
       ORDER BY id ASC
       FOR UPDATE`,
      sortedProductIds
    );

    const productMap = new Map(lockedProducts.map((p) => [p.id, p]));

    for (const productId of sortedProductIds) {
      const product = productMap.get(productId);
      if (!product || Number(product.is_active) !== 1) {
        await connection.rollback();
        if (data.idempotency_key) recentCheckouts.delete(data.idempotency_key);
        return sendError(res, 404, `Product id ${productId} was not found or is inactive`);
      }

      const requestedQty = aggregatedQtyById.get(productId);
      const availableStock = Number(product.stock_quantity);
      if (requestedQty > availableStock) {
        await connection.rollback();
        if (data.idempotency_key) recentCheckouts.delete(data.idempotency_key);
        return sendError(
          res,
          400,
          `Insufficient stock for "${product.name}". Available: ${availableStock}, requested: ${requestedQty}.`,
          {
            product_id: product.id,
            available_stock: availableStock,
            requested_quantity: requestedQty,
          }
        );
      }
    }

    // Build authoritative line items from locked DB prices
    const lineItems = [];
    let subtotal = 0;

    for (const item of data.items) {
      const product = productMap.get(item.product_id);
      const dbSellingPrice = roundCurrency(product.selling_price);
      const dbCostPrice = roundCurrency(product.cost_price);

      if (item.unit_price !== null && Math.abs(item.unit_price - dbSellingPrice) > 0.01) {
        await connection.rollback();
        if (data.idempotency_key) recentCheckouts.delete(data.idempotency_key);
        return sendError(
          res,
          400,
          `Price mismatch for "${product.name}". Current price is ৳${dbSellingPrice}. Please refresh products.`,
          {
            product_id: product.id,
            expected_price: dbSellingPrice,
            received_price: item.unit_price,
          }
        );
      }

      const grossLine = roundCurrency(dbSellingPrice * item.quantity);
      if (item.discount > grossLine) {
        await connection.rollback();
        if (data.idempotency_key) recentCheckouts.delete(data.idempotency_key);
        return sendError(
          res,
          400,
          `Item discount cannot exceed line total for "${product.name}".`
        );
      }

      const lineTotal = roundCurrency(grossLine - item.discount);
      subtotal = roundCurrency(subtotal + lineTotal);

      lineItems.push({
        product_id: product.id,
        sku: product.sku,
        name: product.name,
        unit: product.unit || "pcs",
        quantity: item.quantity,
        unit_price: dbSellingPrice,
        cost_price: dbCostPrice,
        discount: item.discount,
        line_total: lineTotal,
      });
    }

    // Compute sale-level discount, 5% VAT/tax, and total payable
    let discountAmount = 0;
    if (data.discount_percent !== null) {
      discountAmount = Math.round((subtotal * data.discount_percent) / 100);
    } else if (data.explicit_discount !== null) {
      discountAmount = data.explicit_discount;
    }

    if (discountAmount > subtotal) {
      await connection.rollback();
      if (data.idempotency_key) recentCheckouts.delete(data.idempotency_key);
      return sendError(res, 400, "Order discount cannot exceed subtotal");
    }

    const taxableAmount = roundCurrency(subtotal - discountAmount);
    const taxAmount = Math.round(taxableAmount * 0.05);
    const totalAmount = roundCurrency(taxableAmount + taxAmount);

    // Validate payment & calculate amount_paid / due_amount / change_due / status
    let tendered = data.tendered_amount;
    if (data.payment_method === "baki") {
      if (tendered === null) tendered = 0;
      if (tendered > totalAmount) {
        await connection.rollback();
        if (data.idempotency_key) recentCheckouts.delete(data.idempotency_key);
        return sendError(res, 400, "Paid amount for Baki sale cannot exceed total payable");
      }
    } else {
      if (tendered === null) tendered = totalAmount;
      if (data.payment_method === "cash" && tendered < totalAmount) {
        await connection.rollback();
        if (data.idempotency_key) recentCheckouts.delete(data.idempotency_key);
        return sendError(
          res,
          400,
          `Tendered cash (৳${tendered}) is less than total payable (৳${totalAmount}). Use Baki for due sales.`
        );
      }
      if (data.payment_method !== "cash" && tendered < totalAmount) {
        await connection.rollback();
        if (data.idempotency_key) recentCheckouts.delete(data.idempotency_key);
        return sendError(
          res,
          400,
          `Payment amount (৳${tendered}) is less than total payable (৳${totalAmount}).`
        );
      }
    }

    const amountPaid = roundCurrency(Math.min(tendered, totalAmount));
    const dueAmount = roundCurrency(Math.max(0, totalAmount - amountPaid));
    const changeDue = roundCurrency(Math.max(0, tendered - totalAmount));

    let saleStatus = "paid";
    if (dueAmount > 0 && amountPaid > 0) saleStatus = "partial";
    else if (dueAmount > 0 && amountPaid === 0) saleStatus = "pending";

    const invoiceNumber = generateInvoiceNumber();

    // 1. Insert sale header
    const [saleResult] = await connection.query(
      `INSERT INTO sales
        (invoice_number, customer_id, user_id, subtotal, discount, tax, total_amount, amount_paid, due_amount, payment_method, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        invoiceNumber,
        data.customer_id,
        data.user_id,
        subtotal,
        discountAmount,
        taxAmount,
        totalAmount,
        amountPaid,
        dueAmount,
        data.payment_method,
        saleStatus,
      ]
    );
    const saleId = saleResult.insertId;

    // 2. Insert sale_items, deduct stock, and record outward stock_movements
    for (const line of lineItems) {
      await connection.query(
        `INSERT INTO sale_items
          (sale_id, product_id, product_name, quantity, unit_price, cost_price, discount, line_total)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          saleId,
          line.product_id,
          line.name,
          line.quantity,
          line.unit_price,
          line.cost_price,
          line.discount,
          line.line_total,
        ]
      );

      await connection.query(
        `UPDATE products SET stock_quantity = stock_quantity - ? WHERE id = ? AND stock_quantity >= ?`,
        [line.quantity, line.product_id, line.quantity]
      );

      await connection.query(
        `INSERT INTO stock_movements
          (product_id, movement_type, quantity, reference_type, reference_id, note, user_id)
         VALUES (?, 'sale', ?, 'sale', ?, ?, ?)`,
        [
          line.product_id,
          -line.quantity,
          saleId,
          `POS Sale (${invoiceNumber})`,
          data.user_id,
        ]
      );
    }

    // 3. Record payment row when amountPaid > 0 (payments.payment_method ENUM: cash, bkash, nagad, card)
    let paymentId = null;
    const recordedPaymentMethod = PAID_RECORD_METHODS.has(data.payment_method)
      ? data.payment_method
      : data.initial_payment_method || "cash";
    if (amountPaid > 0 && PAID_RECORD_METHODS.has(recordedPaymentMethod)) {
      const [payResult] = await connection.query(
        `INSERT INTO payments
          (customer_id, sale_id, payment_type, amount, payment_method, reference_number)
         VALUES (?, ?, 'customer_payment', ?, ?, ?)`,
        [
          data.customer_id,
          saleId,
          amountPaid,
          recordedPaymentMethod,
          data.reference_number,
        ]
      );
      paymentId = payResult.insertId;
    }

    await connection.commit();

    // Read updated stock & sale_date back cleanly
    const [saleMetaRows] = await pool.query(
      "SELECT sale_date FROM sales WHERE id = ?",
      [saleId]
    );
    const [updatedStockRows] = await pool.query(
      `SELECT id, stock_quantity FROM products WHERE id IN (${placeholders})`,
      sortedProductIds
    );
    const updatedStockMap = new Map(
      updatedStockRows.map((r) => [r.id, Number(r.stock_quantity)])
    );

    const responsePayload = {
      success: true,
      message: `Sale ${invoiceNumber} completed successfully`,
      data: {
        sale_id: saleId,
        invoice_number: invoiceNumber,
        sale_date: saleMetaRows[0]?.sale_date || new Date().toISOString(),
        customer_id: data.customer_id,
        customer_name: resolvedCustomerName,
        items: lineItems.map((l) => ({
          ...l,
          remaining_stock: updatedStockMap.get(l.product_id) ?? null,
        })),
        updated_stocks: updatedStockRows.map((r) => ({
          product_id: r.id,
          stock_quantity: Number(r.stock_quantity),
        })),
        subtotal,
        discount: discountAmount,
        tax: taxAmount,
        total_amount: totalAmount,
        amount_paid: amountPaid,
        due_amount: dueAmount,
        tendered_amount: tendered,
        change_due: changeDue,
        payment_method: data.payment_method,
        payment_id: paymentId,
        status: saleStatus,
      },
    };

    if (data.idempotency_key) {
      recentCheckouts.set(data.idempotency_key, {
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
        console.error("Sales checkout rollback failed:", rollbackError.message);
      }
    }
    if (data.idempotency_key) {
      recentCheckouts.delete(data.idempotency_key);
    }

    console.error("POS checkout failed:", error.message);
    return sendError(res, 500, "Failed to complete POS checkout");
  } finally {
    if (connection) {
      connection.release();
    }
  }
});

// POST /api/sales/:id/payments - collect partial or full due payment for an existing sale
router.post("/:id/payments", async (req, res) => {
  const saleId = parsePositiveInt(req.params.id);
  if (!saleId) {
    return sendError(res, 400, "Sale id must be a positive whole number");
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
  if (!PAID_RECORD_METHODS.has(method)) {
    errors.push("payment_method must be one of: cash, bkash, nagad, card");
  }
  if (errors.length > 0) {
    return sendError(res, 400, "Validation failed", { errors });
  }

  let connection;
  try {
    connection = await pool.getConnection();
    await connection.beginTransaction();

    const [saleRows] = await connection.query(
      "SELECT * FROM sales WHERE id = ? FOR UPDATE",
      [saleId]
    );
    if (saleRows.length === 0) {
      await connection.rollback();
      return sendError(res, 404, "Sale not found");
    }

    const sale = saleRows[0];
    const currentStatus = String(sale.status || "").toLowerCase();
    if (currentStatus === "cancelled") {
      await connection.rollback();
      return sendError(res, 400, "Cannot collect payment on a cancelled sale");
    }

    const currentPaid = roundCurrency(sale.amount_paid);
    const currentDue = roundCurrency(sale.due_amount);

    if (currentDue <= 0) {
      await connection.rollback();
      return sendError(res, 400, "This sale is already fully paid");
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
        (customer_id, sale_id, payment_type, amount, payment_method, reference_number)
       VALUES (?, ?, 'customer_payment', ?, ?, ?)`,
      [sale.customer_id, saleId, amount, method, referenceNumber]
    );

    const newAmountPaid = roundCurrency(currentPaid + amount);
    const newDueAmount = roundCurrency(Math.max(0, currentDue - amount));
    const newStatus = newDueAmount === 0 ? "paid" : "partial";

    // Keep original sales.payment_method unchanged for audit history
    await connection.query(
      `UPDATE sales
       SET amount_paid = ?, due_amount = ?, status = ?
       WHERE id = ?`,
      [newAmountPaid, newDueAmount, newStatus, saleId]
    );

    await connection.commit();

    return res.status(201).json({
      success: true,
      message: `Payment of ৳${amount} recorded for ${sale.invoice_number}`,
      data: {
        payment: {
          id: payResult.insertId,
          sale_id: saleId,
          customer_id: sale.customer_id,
          payment_type: "customer_payment",
          amount,
          payment_method: method,
          reference_number: referenceNumber,
          payment_date: new Date().toISOString(),
        },
        sale: {
          ...sale,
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
        console.error("Due collection rollback failed:", rollbackError.message);
      }
    }
    console.error("Collect payment failed:", error.message);
    return sendError(res, 500, "Failed to record payment");
  } finally {
    if (connection) {
      connection.release();
    }
  }
});

export default router;
