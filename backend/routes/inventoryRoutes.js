import express from "express";
import pool from "../config/db.js";

const router = express.Router();

const SELECT_MOVEMENT = `
  SELECT sm.id,
         sm.product_id,
         p.name AS product_name,
         p.sku AS product_sku,
         p.unit AS product_unit,
         sm.movement_type,
         sm.quantity,
         sm.reference_type,
         sm.reference_id,
         sm.note,
         sm.user_id,
         u.name AS user_name,
         sm.movement_date
  FROM stock_movements sm
  INNER JOIN products p ON p.id = sm.product_id
  LEFT JOIN users u ON u.id = sm.user_id
`;

// Maps UI adjustment types to the existing MySQL ENUM ('purchase','sale','return','adjustment')
// and reference_type values without changing the database schema.
const ADJUSTMENT_TYPE_MAP = {
  inward: { movementType: "purchase", referenceType: "inward", defaultSign: 1 },
  damaged: { movementType: "adjustment", referenceType: "damaged", defaultSign: -1 },
  correction: { movementType: "adjustment", referenceType: "correction", defaultSign: null },
};

// ---------- Helpers ----------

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

function parseSignedInt(value) {
  if (typeof value === "boolean" || typeof value === "object" || value === null || value === undefined) {
    return null;
  }
  const text = String(value).trim();
  if (!/^[+-]?\d+$/.test(text)) return null;
  const num = Number(text);
  return Number.isSafeInteger(num) ? num : null;
}

function parseOptionalText(value) {
  if (isBlank(value)) return { value: null, invalid: false };
  if (typeof value !== "string" && typeof value !== "number") {
    return { value: null, invalid: true };
  }
  const trimmed = String(value).trim();
  return { value: trimmed === "" ? null : trimmed, invalid: false };
}

function normalizeDirection(value) {
  if (isBlank(value)) return null;
  if (typeof value !== "string") return "invalid";
  const dir = value.trim().toLowerCase();
  if (dir === "increase" || dir === "add" || dir === "+" || dir === "in") return 1;
  if (dir === "decrease" || dir === "subtract" || dir === "-" || dir === "out") return -1;
  return "invalid";
}

function validateAdjustmentBody(body) {
  const input = body && typeof body === "object" && !Array.isArray(body) ? body : {};
  const errors = [];

  const productId = parsePositiveInt(input.product_id);
  if (productId === null) {
    errors.push("product_id must be a positive whole number");
  }

  const rawType = input.adjustment_type ?? input.type;
  const typeKey = typeof rawType === "string" ? rawType.trim().toLowerCase() : "";
  const typeConfig = ADJUSTMENT_TYPE_MAP[typeKey] || null;
  if (!typeConfig) {
    errors.push("adjustment_type must be one of: Inward, Damaged, Correction");
  }

  const direction = normalizeDirection(input.direction);
  if (direction === "invalid") {
    errors.push("direction must be 'increase' or 'decrease'");
  }

  let quantityDelta = null;
  if (isBlank(input.quantity)) {
    errors.push("quantity is required");
  } else if (typeConfig) {
    if (typeConfig.defaultSign !== null) {
      // Inward (+) and Damaged (-) always expect a positive whole number
      const positiveQty = parsePositiveInt(input.quantity);
      if (positiveQty === null) {
        errors.push("quantity must be a positive whole number greater than 0");
      } else {
        quantityDelta = positiveQty * typeConfig.defaultSign;
      }
    } else if (direction !== null && direction !== "invalid") {
      // Correction with explicit direction expects a positive whole number
      const positiveQty = parsePositiveInt(input.quantity);
      if (positiveQty === null) {
        errors.push("quantity must be a positive whole number when direction is provided");
      } else {
        quantityDelta = positiveQty * direction;
      }
    } else {
      // Correction without direction accepts a non-zero signed integer (e.g. +5 or -3)
      const signedQty = parseSignedInt(input.quantity);
      if (signedQty === null || signedQty === 0) {
        errors.push("quantity must be a non-zero whole number");
      } else {
        quantityDelta = signedQty;
      }
    }
  } else {
    const signedQty = parseSignedInt(input.quantity);
    if (signedQty === null || signedQty === 0) {
      errors.push("quantity must be a non-zero whole number");
    }
  }

  const note = parseOptionalText(input.note ?? input.reason);
  if (note.invalid) {
    errors.push("note must be text");
  }

  let referenceId = null;
  if (!isBlank(input.reference_id)) {
    referenceId = parsePositiveInt(input.reference_id);
    if (referenceId === null) {
      errors.push("reference_id must be a positive whole number");
    }
  }

  let userId = null;
  if (!isBlank(input.user_id)) {
    userId = parsePositiveInt(input.user_id);
    if (userId === null) {
      errors.push("user_id must be a positive whole number");
    }
  }

  return {
    errors,
    data: {
      product_id: productId,
      movement_type: typeConfig ? typeConfig.movementType : null,
      reference_type: typeConfig ? typeConfig.referenceType : null,
      quantity_delta: quantityDelta,
      reference_id: referenceId,
      note: note.value,
      user_id: userId,
    },
  };
}

// ---------- Routes ----------

// GET /api/inventory/movements - stock movement history with product & user details
router.get("/movements", async (req, res) => {
  const conditions = [];
  const params = [];

  if (!isBlank(req.query.product_id)) {
    const productId = parsePositiveInt(req.query.product_id);
    if (productId === null) {
      return sendError(res, 400, "product_id query parameter must be a positive whole number");
    }
    conditions.push("sm.product_id = ?");
    params.push(productId);
  }

  let limitClause = "";
  if (!isBlank(req.query.limit)) {
    const limit = parsePositiveInt(req.query.limit);
    if (limit === null || limit > 500) {
      return sendError(res, 400, "limit query parameter must be a whole number between 1 and 500");
    }
    limitClause = " LIMIT ?";
    params.push(limit);
  }

  const whereClause = conditions.length > 0 ? ` WHERE ${conditions.join(" AND ")}` : "";

  try {
    const [rows] = await pool.query(
      `${SELECT_MOVEMENT}${whereClause} ORDER BY sm.movement_date DESC, sm.id DESC${limitClause}`,
      params
    );

    res.json({
      success: true,
      count: rows.length,
      data: rows,
    });
  } catch (error) {
    console.error("Get stock movements failed:", error.message);
    sendError(res, 500, "Failed to fetch stock movements");
  }
});

// POST /api/inventory/adjustments - atomically update stock and record movement
router.post("/adjustments", async (req, res) => {
  const { errors, data } = validateAdjustmentBody(req.body);
  if (errors.length > 0) {
    return sendError(res, 400, "Validation failed", { errors });
  }

  let connection;
  try {
    connection = await pool.getConnection();
    await connection.beginTransaction();

    // Lock the active product row to prevent race conditions during concurrent updates
    const [productRows] = await connection.query(
      `SELECT id, name, sku, unit, cost_price, selling_price, stock_quantity, min_stock_level
       FROM products
       WHERE id = ? AND is_active = 1
       FOR UPDATE`,
      [data.product_id]
    );

    if (productRows.length === 0) {
      await connection.rollback();
      return sendError(res, 404, "Product not found");
    }

    const product = productRows[0];
    const previousStock = Number(product.stock_quantity);
    const newStock = previousStock + data.quantity_delta;

    if (newStock < 0) {
      await connection.rollback();
      return sendError(
        res,
        400,
        `Insufficient stock for ${product.name}. Available stock is ${previousStock}, cannot deduct ${Math.abs(data.quantity_delta)}.`,
        {
          available_stock: previousStock,
          requested_change: data.quantity_delta,
        }
      );
    }

    // Update product stock and log the stock movement within the same transaction
    await connection.query(
      "UPDATE products SET stock_quantity = ? WHERE id = ?",
      [newStock, product.id]
    );

    const [insertResult] = await connection.query(
      `INSERT INTO stock_movements
         (product_id, movement_type, quantity, reference_type, reference_id, note, user_id)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        product.id,
        data.movement_type,
        data.quantity_delta,
        data.reference_type,
        data.reference_id,
        data.note,
        data.user_id,
      ]
    );

    await connection.commit();

    const [movementRows] = await pool.query(
      `${SELECT_MOVEMENT} WHERE sm.id = ?`,
      [insertResult.insertId]
    );

    return res.status(201).json({
      success: true,
      message: "Stock adjusted successfully",
      data: {
        product: {
          id: product.id,
          name: product.name,
          sku: product.sku,
          unit: product.unit,
          previous_stock: previousStock,
          stock_quantity: newStock,
          min_stock_level: Number(product.min_stock_level),
        },
        movement: movementRows[0],
      },
    });
  } catch (error) {
    if (connection) {
      try {
        await connection.rollback();
      } catch (rollbackError) {
        console.error("Stock adjustment rollback failed:", rollbackError.message);
      }
    }

    if (error.code === "ER_NO_REFERENCED_ROW_2") {
      return sendError(res, 400, "Invalid user_id or product_id reference");
    }

    console.error("Stock adjustment failed:", error.message);
    return sendError(res, 500, "Failed to apply stock adjustment");
  } finally {
    if (connection) {
      connection.release();
    }
  }
});

export default router;
