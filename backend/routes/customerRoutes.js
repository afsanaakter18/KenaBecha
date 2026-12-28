import express from "express";
import pool from "../config/db.js";

const router = express.Router();

function sendError(res, status, message, extra = {}) {
  return res.status(status).json({ success: false, message, ...extra });
}

function parsePositiveInt(value) {
  const text = String(value ?? "").trim();
  if (!/^\d+$/.test(text)) return null;
  const num = Number(text);
  return Number.isSafeInteger(num) && num > 0 ? num : null;
}

function normalizeOptionalString(value, maxLength) {
  if (value === undefined || value === null) return null;
  const text = String(value).trim();
  if (text === "") return null;
  return maxLength ? text.slice(0, maxLength) : text;
}

// GET /api/customers - list customers with aggregated sales/payment totals
router.get("/", async (req, res) => {
  try {
    const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
    const params = [];
    let whereClause = "";

    if (q) {
      const like = `%${q}%`;
      whereClause = "WHERE c.name LIKE ? OR c.phone LIKE ?";
      params.push(like, like);
    }

    const [rows] = await pool.query(
      `SELECT
         c.id,
         c.name,
         c.phone,
         c.email,
         c.address,
         c.credit_limit,
         c.created_at,
         COUNT(s.id) AS total_purchases,
         COALESCE(SUM(CASE WHEN s.status != 'cancelled' THEN s.total_amount ELSE 0 END), 0) AS total_amount,
         COALESCE(SUM(CASE WHEN s.status != 'cancelled' THEN s.amount_paid ELSE 0 END), 0) AS total_paid,
         COALESCE(SUM(CASE WHEN s.status != 'cancelled' THEN s.due_amount ELSE 0 END), 0) AS total_due
       FROM customers c
       LEFT JOIN sales s ON s.customer_id = c.id
       ${whereClause}
       GROUP BY c.id
       ORDER BY c.id DESC`,
      params
    );

    res.json({ success: true, count: rows.length, data: rows });
  } catch (error) {
    console.error("Get customers failed:", error.message);
    sendError(res, 500, "Failed to fetch customers");
  }
});

// GET /api/customers/:id - customer details with invoices and payment history
router.get("/:id", async (req, res) => {
  const id = parsePositiveInt(req.params.id);
  if (!id) {
    return sendError(res, 400, "Customer id must be a positive whole number");
  }

  try {
    const [custRows] = await pool.query(
      "SELECT id, name, phone, email, address, credit_limit, created_at FROM customers WHERE id = ?",
      [id]
    );
    if (custRows.length === 0) {
      return sendError(res, 404, "Customer not found");
    }

    const [sales] = await pool.query(
      `SELECT id, invoice_number, total_amount, amount_paid, due_amount, payment_method, status, sale_date
       FROM sales
       WHERE customer_id = ?
       ORDER BY sale_date DESC, id DESC`,
      [id]
    );

    const [payments] = await pool.query(
      `SELECT p.*, s.invoice_number
       FROM payments p
       LEFT JOIN sales s ON s.id = p.sale_id
       WHERE p.customer_id = ? AND p.payment_type = 'customer_payment'
       ORDER BY p.payment_date DESC, p.id DESC`,
      [id]
    );

    const activeSales = sales.filter((s) => String(s.status).toLowerCase() !== "cancelled");
    const summary = {
      total_purchases: activeSales.length,
      total_amount: activeSales.reduce((sum, s) => sum + Number(s.total_amount ?? 0), 0),
      total_paid: activeSales.reduce((sum, s) => sum + Number(s.amount_paid ?? 0), 0),
      total_due: activeSales.reduce((sum, s) => sum + Number(s.due_amount ?? 0), 0),
    };

    res.json({
      success: true,
      data: {
        customer: custRows[0],
        summary,
        sales,
        payments,
      },
    });
  } catch (error) {
    console.error("Get customer details failed:", error.message);
    sendError(res, 500, "Failed to fetch customer details");
  }
});

// POST /api/customers - create a new customer
router.post("/", async (req, res) => {
  const input = req.body && typeof req.body === "object" && !Array.isArray(req.body) ? req.body : {};
  const name = typeof input.name === "string" ? input.name.trim() : "";
  if (!name) {
    return sendError(res, 400, "Customer name is required");
  }

  const phone = normalizeOptionalString(input.phone, 20);
  const email = normalizeOptionalString(input.email, 150);
  const address = normalizeOptionalString(input.address);

  try {
    const [result] = await pool.query(
      `INSERT INTO customers (name, phone, email, address) VALUES (?, ?, ?, ?)`,
      [name.slice(0, 150), phone, email, address]
    );
    const [rows] = await pool.query(
      "SELECT id, name, phone, email, address, credit_limit, created_at FROM customers WHERE id = ?",
      [result.insertId]
    );
    res.status(201).json({
      success: true,
      message: "Customer created successfully",
      data: rows[0],
    });
  } catch (error) {
    console.error("Create customer failed:", error.message);
    sendError(res, 500, "Failed to create customer");
  }
});

export default router;
