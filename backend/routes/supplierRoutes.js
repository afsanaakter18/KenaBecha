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

function validateSupplierPayload(body) {
  const input = body && typeof body === "object" && !Array.isArray(body) ? body : {};
  const name = typeof input.name === "string" ? input.name.trim() : "";
  const companyName = normalizeOptionalString(input.company_name, 150);
  const phone = normalizeOptionalString(input.phone, 20);
  const email = normalizeOptionalString(input.email, 150);
  const address = normalizeOptionalString(input.address);

  const errors = [];
  if (!name) {
    errors.push("name is required");
  } else if (name.length > 150) {
    errors.push("name must be 150 characters or fewer");
  }
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.push("email must be a valid email address");
  }

  return {
    errors,
    data: {
      name,
      company_name: companyName,
      phone,
      email,
      address,
    },
  };
}

// GET /api/suppliers - list all suppliers with optional search
router.get("/", async (req, res) => {
  try {
    const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
    let sql = `SELECT id, name, company_name, phone, email, address, created_at FROM suppliers`;
    const params = [];

    if (q) {
      sql += ` WHERE name LIKE ? OR company_name LIKE ? OR phone LIKE ? OR email LIKE ? OR address LIKE ?`;
      const like = `%${q}%`;
      params.push(like, like, like, like, like);
    }

    sql += ` ORDER BY id DESC`;

    const [rows] = await pool.query(sql, params);
    res.json({ success: true, count: rows.length, data: rows });
  } catch (error) {
    console.error("Get suppliers failed:", error.message);
    sendError(res, 500, "Failed to fetch suppliers");
  }
});

// GET /api/suppliers/:id - get a single supplier
router.get("/:id", async (req, res) => {
  const id = parsePositiveInt(req.params.id);
  if (!id) {
    return sendError(res, 400, "Supplier id must be a positive whole number");
  }

  try {
    const [rows] = await pool.query(
      `SELECT id, name, company_name, phone, email, address, created_at
       FROM suppliers
       WHERE id = ?`,
      [id]
    );
    if (rows.length === 0) {
      return sendError(res, 404, "Supplier not found");
    }
    res.json({ success: true, data: rows[0] });
  } catch (error) {
    console.error("Get supplier failed:", error.message);
    sendError(res, 500, "Failed to fetch supplier");
  }
});

// POST /api/suppliers - create a supplier
router.post("/", async (req, res) => {
  const { errors, data } = validateSupplierPayload(req.body);
  if (errors.length > 0) {
    return sendError(res, 400, "Validation failed", { errors });
  }

  try {
    const [result] = await pool.query(
      `INSERT INTO suppliers (name, company_name, phone, email, address)
       VALUES (?, ?, ?, ?, ?)`,
      [data.name, data.company_name, data.phone, data.email, data.address]
    );

    const [rows] = await pool.query(
      `SELECT id, name, company_name, phone, email, address, created_at
       FROM suppliers
       WHERE id = ?`,
      [result.insertId]
    );

    res.status(201).json({
      success: true,
      message: "Supplier created successfully",
      data: rows[0],
    });
  } catch (error) {
    console.error("Create supplier failed:", error.message);
    sendError(res, 500, "Failed to create supplier");
  }
});

// PUT /api/suppliers/:id - update an existing supplier
router.put("/:id", async (req, res) => {
  const id = parsePositiveInt(req.params.id);
  if (!id) {
    return sendError(res, 400, "Supplier id must be a positive whole number");
  }

  const { errors, data } = validateSupplierPayload(req.body);
  if (errors.length > 0) {
    return sendError(res, 400, "Validation failed", { errors });
  }

  try {
    const [existing] = await pool.query(
      `SELECT id FROM suppliers WHERE id = ?`,
      [id]
    );
    if (existing.length === 0) {
      return sendError(res, 404, "Supplier not found");
    }

    await pool.query(
      `UPDATE suppliers
       SET name = ?, company_name = ?, phone = ?, email = ?, address = ?
       WHERE id = ?`,
      [data.name, data.company_name, data.phone, data.email, data.address, id]
    );

    const [rows] = await pool.query(
      `SELECT id, name, company_name, phone, email, address, created_at
       FROM suppliers
       WHERE id = ?`,
      [id]
    );

    res.json({
      success: true,
      message: "Supplier updated successfully",
      data: rows[0],
    });
  } catch (error) {
    console.error("Update supplier failed:", error.message);
    sendError(res, 500, "Failed to update supplier");
  }
});

// DELETE /api/suppliers/:id - delete a supplier
router.delete("/:id", async (req, res) => {
  const id = parsePositiveInt(req.params.id);
  if (!id) {
    return sendError(res, 400, "Supplier id must be a positive whole number");
  }

  try {
    const [result] = await pool.query(
      `DELETE FROM suppliers WHERE id = ?`,
      [id]
    );
    if (result.affectedRows === 0) {
      return sendError(res, 404, "Supplier not found");
    }

    res.json({
      success: true,
      message: "Supplier deleted successfully",
    });
  } catch (error) {
    if (error.code === "ER_ROW_IS_REFERENCED_2") {
      return sendError(
        res,
        409,
        "Cannot delete supplier because it is linked to existing purchase records."
      );
    }
    console.error("Delete supplier failed:", error.message);
    sendError(res, 500, "Failed to delete supplier");
  }
});

export default router;
