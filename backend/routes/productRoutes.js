import express from "express";
import pool from "../config/db.js";
import {
  executeCatalogImport,
  loadVerifiedCatalogFromDisk,
} from "../utils/catalogImport.js";

const router = express.Router();

const SELECT_PRODUCT = `
  SELECT p.id, p.category_id, c.name AS category_name, p.name, p.sku,
         p.barcode, p.description, p.cost_price, p.selling_price,
         p.stock_quantity, p.min_stock_level, p.unit, p.is_active,
         p.created_at, p.updated_at
  FROM products p
  LEFT JOIN categories c ON c.id = p.category_id
`;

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

function parseNumber(value) {
  if (typeof value === "boolean" || typeof value === "object" || value === null || value === undefined) {
    return NaN;
  }
  const text = String(value).trim();
  if (text === "") return NaN;
  return Number(text);
}

// Validates and trims a text field; returns { value, invalid }
function parseTextField(value, required = false) {
  if (isBlank(value)) {
    return { value: null, invalid: false, missing: required };
  }
  if (typeof value !== "string" && typeof value !== "number") {
    return { value: null, invalid: true, missing: false };
  }
  const trimmed = String(value).trim();
  if (trimmed === "") {
    return { value: null, invalid: false, missing: required };
  }
  return { value: trimmed, invalid: false, missing: false };
}

// Validates request body for POST and PUT and returns { errors, data }
function validateProduct(body) {
  const input = body && typeof body === "object" && !Array.isArray(body) ? body : {};
  const errors = [];

  const name = parseTextField(input.name, true);
  if (name.missing) errors.push("name is required");
  else if (name.invalid) errors.push("name must be text");

  const sku = parseTextField(input.sku, true);
  if (sku.missing) errors.push("sku is required");
  else if (sku.invalid) errors.push("sku must be text");

  const barcode = parseTextField(input.barcode);
  if (barcode.invalid) errors.push("barcode must be text");

  const description = parseTextField(input.description);
  if (description.invalid) errors.push("description must be text");

  const unit = parseTextField(input.unit);
  if (unit.invalid) errors.push("unit must be text");

  const costPrice = parseNumber(input.cost_price);
  if (isBlank(input.cost_price)) {
    errors.push("cost_price is required");
  } else if (!Number.isFinite(costPrice) || costPrice < 0) {
    errors.push("cost_price must be a number 0 or greater");
  }

  const sellingPrice = parseNumber(input.selling_price);
  if (isBlank(input.selling_price)) {
    errors.push("selling_price is required");
  } else if (!Number.isFinite(sellingPrice) || sellingPrice < 0) {
    errors.push("selling_price must be a number 0 or greater");
  }

  const stockQuantity = parseNumber(input.stock_quantity);
  if (isBlank(input.stock_quantity)) {
    errors.push("stock_quantity is required");
  } else if (!Number.isInteger(stockQuantity) || stockQuantity < 0) {
    errors.push("stock_quantity must be a whole number 0 or greater");
  }

  let categoryId = null;
  if (!isBlank(input.category_id)) {
    categoryId = parsePositiveInt(input.category_id);
    if (categoryId === null) {
      errors.push("category_id must be a positive whole number");
    }
  }

  // Optional: if not given, leave as null so DB default (POST) or existing value (PUT) applies
  let minStock = null;
  if (!isBlank(input.min_stock_level)) {
    minStock = parseNumber(input.min_stock_level);
    if (!Number.isInteger(minStock) || minStock < 0) {
      errors.push("min_stock_level must be a whole number 0 or greater");
    }
  }

  return {
    errors,
    data: {
      category_id: categoryId,
      name: name.value,
      sku: sku.value,
      barcode: barcode.value,
      description: description.value,
      cost_price: costPrice,
      selling_price: sellingPrice,
      stock_quantity: stockQuantity,
      min_stock_level: minStock,
      unit: unit.value,
    },
  };
}

// Checks if another product already uses the same SKU or barcode
async function findDuplicateField(sku, barcode, excludeId = null) {
  let sql = "SELECT id, sku, barcode FROM products WHERE (sku = ?";
  const params = [sku];

  if (barcode !== null) {
    sql += " OR barcode = ?";
    params.push(barcode);
  }
  sql += ")";

  if (excludeId !== null) {
    sql += " AND id <> ?";
    params.push(excludeId);
  }

  sql += " LIMIT 1";

  const [rows] = await pool.query(sql, params);
  if (!rows.length) return null;

  const existing = rows[0];
  if (existing.sku && existing.sku.toLowerCase() === sku.toLowerCase()) {
    return "SKU";
  }
  return "barcode";
}

// Handles database errors for create/update. Returns true if a response was sent.
function handleDbError(error, res) {
  if (error.code === "ER_DUP_ENTRY") {
    const msg = String(error.sqlMessage || "").toLowerCase();
    const field = msg.includes("barcode") ? "barcode" : "SKU";
    sendError(res, 409, `A product with this ${field} already exists`);
    return true;
  }
  if (error.code === "ER_NO_REFERENCED_ROW_2") {
    sendError(res, 400, "category_id does not match any existing category");
    return true;
  }
  return false;
}

async function findActiveProduct(id) {
  const [rows] = await pool.query(
    `${SELECT_PRODUCT} WHERE p.id = ? AND p.is_active = 1`,
    [id]
  );
  return rows[0] || null;
}

// ---------- Routes ----------

// GET /api/products - get all active products with category name
router.get("/", async (req, res) => {
  try {
    const [rows] = await pool.query(
      `${SELECT_PRODUCT} WHERE p.is_active = 1 ORDER BY p.id DESC`
    );
    res.json({ success: true, count: rows.length, data: rows });
  } catch (error) {
    console.error("Get products failed:", error.message);
    sendError(res, 500, "Failed to fetch products");
  }
});

// POST /api/products/import - dry-run preview or transactional bulk catalog import
router.post("/import", async (req, res) => {
  const body = req.body && typeof req.body === "object" && !Array.isArray(req.body) ? req.body : {};
  // Default to dryRun = true unless explicitly confirmed as false
  const dryRun = body.dryRun !== false;
  const duplicateStrategy = body.duplicateStrategy === "update" ? "update" : "skip";

  try {
    let products = body.products;
    if (body.source === "verified-catalog") {
      products = await loadVerifiedCatalogFromDisk();
    }

    if (!Array.isArray(products) || products.length === 0) {
      return sendError(
        res,
        400,
        "Provide a non-empty products array or source: 'verified-catalog'"
      );
    }

    const summary = await executeCatalogImport({
      pool,
      products,
      dryRun,
      duplicateStrategy,
    });

    res.status(dryRun ? 200 : 201).json({
      success: true,
      message: dryRun
        ? "Dry-run preview completed (no database changes made)"
        : `Catalog import completed: ${summary.insertedCount} inserted, ${summary.updatedCount} updated, ${summary.skippedCount} skipped`,
      data: summary,
    });
  } catch (error) {
    if (error.status === 400) {
      return sendError(res, 400, error.message);
    }
    if (handleDbError(error, res)) return;
    console.error("Catalog import failed:", error.message);
    sendError(res, 500, "Failed to import catalog");
  }
});

// GET /api/products/:id - get one active product by ID
router.get("/:id", async (req, res) => {
  const productId = parsePositiveInt(req.params.id);
  if (!productId) {
    return sendError(res, 400, "Product id must be a positive whole number");
  }

  try {
    const product = await findActiveProduct(productId);
    if (!product) return sendError(res, 404, "Product not found");

    res.json({ success: true, data: product });
  } catch (error) {
    console.error("Get product failed:", error.message);
    sendError(res, 500, "Failed to fetch product");
  }
});

// POST /api/products - create a new product
router.post("/", async (req, res) => {
  const { errors, data } = validateProduct(req.body);
  if (errors.length) {
    return sendError(res, 400, "Validation failed", { errors });
  }

  try {
    const duplicateField = await findDuplicateField(data.sku, data.barcode);
    if (duplicateField) {
      return sendError(res, 409, `A product with this ${duplicateField} already exists`);
    }

    // Only include min_stock_level / unit if provided so database defaults apply
    const columns = [
      "category_id",
      "name",
      "sku",
      "barcode",
      "description",
      "cost_price",
      "selling_price",
      "stock_quantity",
    ];
    const values = columns.map((col) => data[col]);

    if (data.min_stock_level !== null) {
      columns.push("min_stock_level");
      values.push(data.min_stock_level);
    }
    if (data.unit !== null) {
      columns.push("unit");
      values.push(data.unit);
    }

    const placeholders = columns.map(() => "?").join(", ");
    const [result] = await pool.query(
      `INSERT INTO products (${columns.join(", ")}) VALUES (${placeholders})`,
      values
    );

    const product = await findActiveProduct(result.insertId);
    res.status(201).json({
      success: true,
      message: "Product created successfully",
      data: product,
    });
  } catch (error) {
    if (handleDbError(error, res)) return;
    console.error("Create product failed:", error.message);
    sendError(res, 500, "Failed to create product");
  }
});

// PUT /api/products/:id - update an existing active product
router.put("/:id", async (req, res) => {
  const productId = parsePositiveInt(req.params.id);
  if (!productId) {
    return sendError(res, 400, "Product id must be a positive whole number");
  }

  const { errors, data } = validateProduct(req.body);
  if (errors.length) {
    return sendError(res, 400, "Validation failed", { errors });
  }

  try {
    const existing = await findActiveProduct(productId);
    if (!existing) return sendError(res, 404, "Product not found");

    const duplicateField = await findDuplicateField(data.sku, data.barcode, productId);
    if (duplicateField) {
      return sendError(res, 409, `A product with this ${duplicateField} already exists`);
    }

    // Keep current min_stock_level / unit if not provided in the request
    const minStock =
      data.min_stock_level !== null ? data.min_stock_level : existing.min_stock_level;
    const unit = data.unit !== null ? data.unit : existing.unit;

    await pool.query(
      `UPDATE products
       SET category_id = ?, name = ?, sku = ?, barcode = ?, description = ?,
           cost_price = ?, selling_price = ?, stock_quantity = ?,
           min_stock_level = ?, unit = ?
       WHERE id = ? AND is_active = 1`,
      [
        data.category_id,
        data.name,
        data.sku,
        data.barcode,
        data.description,
        data.cost_price,
        data.selling_price,
        data.stock_quantity,
        minStock,
        unit,
        productId,
      ]
    );

    const product = await findActiveProduct(productId);
    res.json({
      success: true,
      message: "Product updated successfully",
      data: product,
    });
  } catch (error) {
    if (handleDbError(error, res)) return;
    console.error("Update product failed:", error.message);
    sendError(res, 500, "Failed to update product");
  }
});

// DELETE /api/products/:id - soft-delete a product (set is_active = 0)
router.delete("/:id", async (req, res) => {
  const productId = parsePositiveInt(req.params.id);
  if (!productId) {
    return sendError(res, 400, "Product id must be a positive whole number");
  }

  try {
    const [result] = await pool.query(
      "UPDATE products SET is_active = 0 WHERE id = ? AND is_active = 1",
      [productId]
    );

    if (result.affectedRows === 0) {
      return sendError(res, 404, "Product not found");
    }

    res.json({ success: true, message: "Product deleted successfully" });
  } catch (error) {
    console.error("Delete product failed:", error.message);
    sendError(res, 500, "Failed to delete product");
  }
});

export default router;
