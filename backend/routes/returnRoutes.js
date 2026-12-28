import express from "express";
import crypto from "crypto";
import pool from "../config/db.js";

const router = express.Router();

const VALID_REFUND_METHODS = new Set(["cash", "bkash", "nagad", "card", "due_adjustment"]);
const VALID_CONDITIONS = new Set(["good", "damaged"]);

const recentReturns = new Map();
const IDEMPOTENCY_TTL_MS = 5 * 60 * 1000;

let tablesEnsured = false;

async function ensureReturnTables() {
  if (tablesEnsured) return;
  await pool.query(`
    CREATE TABLE IF NOT EXISTS sale_returns (
      id INT AUTO_INCREMENT PRIMARY KEY,
      sale_id INT NOT NULL,
      return_number VARCHAR(50) NOT NULL UNIQUE,
      refund_amount DECIMAL(10,2) NOT NULL DEFAULT 0.00,
      due_adjusted DECIMAL(10,2) NOT NULL DEFAULT 0.00,
      refund_method ENUM('cash','bkash','nagad','card','due_adjustment') NOT NULL DEFAULT 'cash',
      reason TEXT NULL,
      return_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT fk_sale_returns_sale FOREIGN KEY (sale_id) REFERENCES sales(id)
    )
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS sale_return_items (
      id INT AUTO_INCREMENT PRIMARY KEY,
      return_id INT NOT NULL,
      sale_item_id INT NOT NULL,
      product_id INT NOT NULL,
      quantity INT NOT NULL,
      unit_price DECIMAL(10,2) NOT NULL,
      refund_amount DECIMAL(10,2) NOT NULL,
      item_condition ENUM('good','damaged') NOT NULL DEFAULT 'good',
      CONSTRAINT fk_sri_return FOREIGN KEY (return_id) REFERENCES sale_returns(id) ON DELETE CASCADE,
      CONSTRAINT fk_sri_sale_item FOREIGN KEY (sale_item_id) REFERENCES sale_items(id),
      CONSTRAINT fk_sri_product FOREIGN KEY (product_id) REFERENCES products(id)
    )
  `);
  tablesEnsured = true;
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

function roundCurrency(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

function generateReturnNumber() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  const suffix = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `RET-${y}${m}${day}-${suffix}`;
}

function cleanupRecentReturns() {
  const now = Date.now();
  for (const [key, entry] of recentReturns.entries()) {
    if (now - entry.createdAt > IDEMPOTENCY_TTL_MS) recentReturns.delete(key);
  }
}

// GET /api/returns - list all sales returns with items
router.get("/", async (req, res) => {
  try {
    await ensureReturnTables();
    const saleIdFilter = parsePositiveInt(req.query.sale_id);
    const whereClause = saleIdFilter ? "WHERE sr.sale_id = ?" : "";
    const params = saleIdFilter ? [saleIdFilter] : [];

    const [rows] = await pool.query(
      `SELECT sr.*, s.invoice_number, c.name AS customer_name
       FROM sale_returns sr
       LEFT JOIN sales s ON s.id = sr.sale_id
       LEFT JOIN customers c ON c.id = s.customer_id
       ${whereClause}
       ORDER BY sr.return_date DESC, sr.id DESC
       LIMIT 100`,
      params
    );

    if (rows.length === 0) {
      return res.json({ success: true, count: 0, data: [] });
    }

    const returnIds = rows.map((r) => r.id);
    const placeholders = returnIds.map(() => "?").join(", ");
    const [itemRows] = await pool.query(
      `SELECT sri.*, pr.name AS product_name, pr.sku AS product_sku, pr.unit AS product_unit
       FROM sale_return_items sri
       LEFT JOIN products pr ON pr.id = sri.product_id
       WHERE sri.return_id IN (${placeholders})
       ORDER BY sri.id ASC`,
      returnIds
    );

    const byReturn = new Map();
    for (const item of itemRows) {
      if (!byReturn.has(item.return_id)) byReturn.set(item.return_id, []);
      byReturn.get(item.return_id).push(item);
    }

    res.json({
      success: true,
      count: rows.length,
      data: rows.map((r) => ({ ...r, items: byReturn.get(r.id) || [] })),
    });
  } catch (error) {
    console.error("Get returns failed:", error.message);
    sendError(res, 500, "Failed to fetch sales returns");
  }
});

// POST /api/returns - transactional partial/full sales return & refund
router.post("/", async (req, res) => {
  cleanupRecentReturns();
  await ensureReturnTables();

  const input = req.body && typeof req.body === "object" && !Array.isArray(req.body) ? req.body : {};
  const errors = [];

  const saleId = parsePositiveInt(input.sale_id);
  if (!saleId) errors.push("sale_id must be a positive whole number");

  const refundMethod = typeof input.refund_method === "string"
    ? input.refund_method.trim().toLowerCase()
    : "cash";
  if (!VALID_REFUND_METHODS.has(refundMethod)) {
    errors.push("refund_method must be one of: cash, bkash, nagad, card, due_adjustment");
  }

  const reason = typeof input.reason === "string" && input.reason.trim() !== ""
    ? input.reason.trim().slice(0, 500)
    : null;

  const rawItems = Array.isArray(input.items) ? input.items : [];
  if (rawItems.length === 0) errors.push("items must be a non-empty array");

  const normalizedItems = [];
  for (let i = 0; i < rawItems.length; i++) {
    const raw = rawItems[i] && typeof rawItems[i] === "object" ? rawItems[i] : {};
    const saleItemId = parsePositiveInt(raw.sale_item_id);
    const quantity = parsePositiveInt(raw.quantity);
    const condition = typeof raw.item_condition === "string"
      ? raw.item_condition.trim().toLowerCase()
      : "good";

    if (!saleItemId) errors.push(`items[${i}].sale_item_id must be a positive whole number`);
    if (!quantity) errors.push(`items[${i}].quantity must be a positive whole number`);
    if (!VALID_CONDITIONS.has(condition)) {
      errors.push(`items[${i}].item_condition must be 'good' or 'damaged'`);
    }

    if (saleItemId && quantity && VALID_CONDITIONS.has(condition)) {
      normalizedItems.push({ sale_item_id: saleItemId, quantity, item_condition: condition });
    }
  }

  const idempotencyKey =
    typeof input.idempotency_key === "string" && input.idempotency_key.trim() !== ""
      ? input.idempotency_key.trim().slice(0, 120)
      : null;

  if (errors.length > 0) {
    return sendError(res, 400, "Validation failed", { errors });
  }

  if (idempotencyKey && recentReturns.has(idempotencyKey)) {
    const cached = recentReturns.get(idempotencyKey);
    if (cached.inFlight) return sendError(res, 409, "Return submission already in progress.");
    return res.status(200).json({ ...cached.payload, duplicate: true });
  }
  if (idempotencyKey) {
    recentReturns.set(idempotencyKey, { inFlight: true, createdAt: Date.now() });
  }

  let connection;
  try {
    connection = await pool.getConnection();
    await connection.beginTransaction();

    const [saleRows] = await connection.query("SELECT * FROM sales WHERE id = ? FOR UPDATE", [saleId]);
    if (saleRows.length === 0) {
      await connection.rollback();
      if (idempotencyKey) recentReturns.delete(idempotencyKey);
      return sendError(res, 404, "Sale not found");
    }
    const sale = saleRows[0];
    if (String(sale.status).toLowerCase() === "cancelled") {
      await connection.rollback();
      if (idempotencyKey) recentReturns.delete(idempotencyKey);
      return sendError(res, 400, "Cannot return items from a cancelled sale");
    }

    const [saleItems] = await connection.query(
      "SELECT * FROM sale_items WHERE sale_id = ? FOR UPDATE",
      [saleId]
    );
    const saleItemMap = new Map(saleItems.map((si) => [si.id, si]));

    const [prevReturns] = await connection.query(
      `SELECT sri.sale_item_id, COALESCE(SUM(sri.quantity), 0) AS returned_qty
       FROM sale_return_items sri
       INNER JOIN sale_returns sr ON sr.id = sri.return_id
       WHERE sr.sale_id = ?
       GROUP BY sri.sale_item_id`,
      [saleId]
    );
    const prevReturnedMap = new Map(prevReturns.map((r) => [r.sale_item_id, Number(r.returned_qty)]));

    const requestedByItem = new Map();
    for (const line of normalizedItems) {
      requestedByItem.set(
        line.sale_item_id,
        (requestedByItem.get(line.sale_item_id) || 0) + line.quantity
      );
    }

    const saleSubtotal = Number(sale.subtotal ?? 0);
    const orderDiscountRatio = saleSubtotal > 0 ? Number(sale.discount ?? 0) / saleSubtotal : 0;

    let totalRefund = 0;
    const processedLines = [];

    for (const line of normalizedItems) {
      const si = saleItemMap.get(line.sale_item_id);
      if (!si) {
        await connection.rollback();
        if (idempotencyKey) recentReturns.delete(idempotencyKey);
        return sendError(res, 400, `Sale item id ${line.sale_item_id} does not belong to this invoice`);
      }

      const soldQty = Number(si.quantity);
      const alreadyReturned = prevReturnedMap.get(si.id) || 0;
      const maxReturnable = soldQty - alreadyReturned;
      const totalRequested = requestedByItem.get(si.id) || 0;

      if (totalRequested > maxReturnable) {
        await connection.rollback();
        if (idempotencyKey) recentReturns.delete(idempotencyKey);
        return sendError(
          res,
          400,
          `Cannot return ${totalRequested} of "${si.product_name}". Max returnable: ${maxReturnable}.`
        );
      }

      const effectiveUnitPrice = soldQty > 0 ? Number(si.line_total) / soldQty : Number(si.unit_price);
      const netUnitAfterOrderDiscount = roundCurrency(effectiveUnitPrice * (1 - orderDiscountRatio));
      const lineRefund = roundCurrency(netUnitAfterOrderDiscount * line.quantity);
      totalRefund = roundCurrency(totalRefund + lineRefund);

      processedLines.push({
        sale_item_id: si.id,
        product_id: si.product_id,
        product_name: si.product_name,
        quantity: line.quantity,
        unit_price: netUnitAfterOrderDiscount,
        refund_amount: lineRefund,
        item_condition: line.item_condition,
      });
    }

    const currentDue = roundCurrency(sale.due_amount);
    let dueAdjusted = 0;
    if (refundMethod === "due_adjustment" && currentDue > 0) {
      dueAdjusted = roundCurrency(Math.min(currentDue, totalRefund));
      const newDue = roundCurrency(Math.max(0, currentDue - dueAdjusted));
      const newStatus = newDue === 0 ? "paid" : Number(sale.amount_paid) > 0 ? "partial" : "pending";
      await connection.query(
        "UPDATE sales SET due_amount = ?, status = ? WHERE id = ?",
        [newDue, newStatus, saleId]
      );
    }

    const returnNumber = generateReturnNumber();
    const [retResult] = await connection.query(
      `INSERT INTO sale_returns (sale_id, return_number, refund_amount, due_adjusted, refund_method, reason)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [saleId, returnNumber, totalRefund, dueAdjusted, refundMethod, reason]
    );
    const returnId = retResult.insertId;

    for (const line of processedLines) {
      await connection.query(
        `INSERT INTO sale_return_items
           (return_id, sale_item_id, product_id, quantity, unit_price, refund_amount, item_condition)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          returnId,
          line.sale_item_id,
          line.product_id,
          line.quantity,
          line.unit_price,
          line.refund_amount,
          line.item_condition,
        ]
      );

      if (line.item_condition === "good") {
        await connection.query(
          "UPDATE products SET stock_quantity = stock_quantity + ? WHERE id = ?",
          [line.quantity, line.product_id]
        );
        await connection.query(
          `INSERT INTO stock_movements
             (product_id, movement_type, quantity, reference_type, reference_id, note, user_id)
           VALUES (?, 'return', ?, 'sale_return', ?, ?, NULL)`,
          [
            line.product_id,
            line.quantity,
            returnId,
            `Return ${returnNumber} (${sale.invoice_number}) - Good condition`,
          ]
        );
      } else {
        await connection.query(
          `INSERT INTO stock_movements
             (product_id, movement_type, quantity, reference_type, reference_id, note, user_id)
           VALUES (?, 'return', 0, 'sale_return', ?, ?, NULL)`,
          [
            line.product_id,
            returnId,
            `Return ${returnNumber} (${sale.invoice_number}) - Damaged (not restocked, qty ${line.quantity})`,
          ]
        );
      }
    }

    await connection.commit();

    const responsePayload = {
      success: true,
      message: `Return ${returnNumber} processed (Refund: ৳${totalRefund})`,
      data: {
        id: returnId,
        sale_id: saleId,
        return_number: returnNumber,
        refund_amount: totalRefund,
        due_adjusted: dueAdjusted,
        refund_method: refundMethod,
        reason,
        return_date: new Date().toISOString(),
        items: processedLines,
      },
    };
    if (idempotencyKey) {
      recentReturns.set(idempotencyKey, {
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
        console.error("Sales return rollback failed:", rollbackError.message);
      }
    }
    if (idempotencyKey) recentReturns.delete(idempotencyKey);
    console.error("Create sales return failed:", error.message);
    return sendError(res, 500, "Failed to process sales return");
  } finally {
    if (connection) connection.release();
  }
});

export default router;
