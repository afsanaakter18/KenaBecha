import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const VERIFIED_CATALOG_PATH = path.resolve(
  __dirname,
  "../../research/product-catalog/product_catalog.json"
);

export function normalizeText(value) {
  return String(value ?? "").replace(/\s+/g, " ").trim();
}

export function normalizeKey(value) {
  return normalizeText(value).toLowerCase();
}

function isBlank(value) {
  return value === undefined || value === null || (typeof value === "string" && value.trim() === "");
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

function parseNonNegativeInt(value, defaultValue = 0) {
  if (isBlank(value)) return defaultValue;
  const num = parseNonNegativeNumber(value);
  return Number.isInteger(num) && num >= 0 ? num : NaN;
}

/**
 * Build factual metadata description without inventing supplier or wholesale info.
 */
function buildCatalogDescription(raw, costPriceIsPlaceholder) {
  if (!isBlank(raw.description) && typeof raw.description === "string") {
    return normalizeText(raw.description);
  }

  const parts = [];
  if (!isBlank(raw.brand)) parts.push(`Brand: ${normalizeText(raw.brand)}`);
  if (!isBlank(raw.pack_size)) parts.push(`Pack: ${normalizeText(raw.pack_size)}`);
  if (costPriceIsPlaceholder) {
    parts.push("Cost price: Unverified (0.00 DB placeholder)");
  }
  if (!isBlank(raw.source_name)) {
    const datePart = !isBlank(raw.verification_date) ? ` (${normalizeText(raw.verification_date)})` : "";
    parts.push(`Source: ${normalizeText(raw.source_name)}${datePart}`);
  }
  if (!isBlank(raw.source_url)) {
    parts.push(`URL: ${normalizeText(raw.source_url)}`);
  }

  return parts.length > 0 ? parts.join(" | ") : null;
}

/**
 * Validate and normalize one catalog product record against MySQL `products` constraints.
 */
export function validateCatalogItem(raw, rowIndex) {
  const item = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  const errors = [];

  const name = normalizeText(item.name);
  if (!name) {
    errors.push("name is required");
  } else if (name.length > 150) {
    errors.push("name exceeds 150 characters");
  }

  const sku = normalizeText(item.sku);
  if (!sku) {
    errors.push("sku is required");
  } else if (sku.length > 100) {
    errors.push("sku exceeds 100 characters");
  }

  const categoryName = normalizeText(item.category);
  if (categoryName.length > 100) {
    errors.push("category exceeds 100 characters");
  }

  const barcode = isBlank(item.barcode) ? null : normalizeText(item.barcode);
  if (barcode !== null && barcode.length > 100) {
    errors.push("barcode exceeds 100 characters");
  }

  // Never invent selling_price if missing or invalid
  const sellingPrice = parseNonNegativeNumber(item.selling_price);
  if (isBlank(item.selling_price)) {
    errors.push("selling_price is required and cannot be invented");
  } else if (Number.isNaN(sellingPrice)) {
    errors.push("selling_price must be a number 0 or greater");
  }

  // MySQL `products.cost_price` is NOT NULL DEFAULT 0.00; store missing cost_price as 0.00 placeholder
  let costPrice = 0;
  let costPriceIsPlaceholder = false;
  if (isBlank(item.cost_price)) {
    costPrice = 0;
    costPriceIsPlaceholder = true;
  } else {
    const parsedCost = parseNonNegativeNumber(item.cost_price);
    if (Number.isNaN(parsedCost)) {
      errors.push("cost_price must be null or a number 0 or greater");
    } else {
      costPrice = parsedCost;
    }
  }

  const stockQuantity = parseNonNegativeInt(item.stock_quantity, 0);
  if (Number.isNaN(stockQuantity)) {
    errors.push("stock_quantity must be a whole number 0 or greater");
  }

  const minStockLevel = parseNonNegativeInt(item.min_stock_level, 0);
  if (Number.isNaN(minStockLevel)) {
    errors.push("min_stock_level must be a whole number 0 or greater");
  }

  let unit = isBlank(item.unit) ? "pcs" : normalizeText(item.unit);
  if (unit.length > 30) {
    errors.push("unit exceeds 30 characters");
  }

  const description = buildCatalogDescription(item, costPriceIsPlaceholder);

  return {
    row: rowIndex + 1,
    errors,
    data: {
      name,
      brand: isBlank(item.brand) ? null : normalizeText(item.brand),
      pack_size: isBlank(item.pack_size) ? null : normalizeText(item.pack_size),
      categoryName: categoryName || null,
      sku,
      barcode,
      description,
      cost_price: Number(costPrice.toFixed(2)),
      costPriceIsPlaceholder,
      selling_price: Number.isNaN(sellingPrice) ? null : Number(sellingPrice.toFixed(2)),
      stock_quantity: stockQuantity,
      min_stock_level: minStockLevel,
      unit,
      source_url: isBlank(item.source_url) ? null : normalizeText(item.source_url),
      source_name: isBlank(item.source_name) ? null : normalizeText(item.source_name),
    },
  };
}

/**
 * Load the curated verified catalog from `research/product-catalog/product_catalog.json`.
 */
export async function loadVerifiedCatalogFromDisk() {
  const raw = await fs.readFile(VERIFIED_CATALOG_PATH, "utf8");
  const parsed = JSON.parse(raw);
  if (!Array.isArray(parsed)) {
    throw new Error("Verified catalog file does not contain a JSON array");
  }
  return parsed;
}

/**
 * Analyze and optionally execute a transactional import into MySQL `categories` & `products`.
 * - `dryRun: true` performs ONLY read-only SELECTs (zero persistent writes / zero AUTO_INCREMENT changes).
 * - `dryRun: false` wraps all category + product inserts/updates in a single MySQL transaction.
 */
export async function executeCatalogImport({
  pool,
  products,
  dryRun = true,
  duplicateStrategy = "skip",
}) {
  if (!Array.isArray(products) || products.length === 0) {
    const err = new Error("products must be a non-empty array");
    err.status = 400;
    throw err;
  }
  if (!["skip", "update"].includes(duplicateStrategy)) {
    const err = new Error("duplicateStrategy must be 'skip' or 'update'");
    err.status = 400;
    throw err;
  }

  const db = dryRun ? pool : await pool.getConnection();
  let inTransaction = false;

  try {
    if (!dryRun) {
      await db.beginTransaction();
      inTransaction = true;
    }

    // 1. Load existing categories & products (all rows including inactive for UNIQUE key safety)
    const [existingCategoryRows] = await db.query(
      "SELECT id, name FROM categories"
    );
    const categoryMap = new Map();
    for (const row of existingCategoryRows) {
      categoryMap.set(normalizeKey(row.name), row.id);
    }

    const [existingProductRows] = await db.query(
      "SELECT id, category_id, name, sku, barcode, cost_price, selling_price, stock_quantity, min_stock_level, unit, is_active FROM products"
    );
    const skuMap = new Map();
    const barcodeMap = new Map();
    const nameMap = new Map();
    for (const row of existingProductRows) {
      if (row.sku) skuMap.set(normalizeKey(row.sku), row);
      if (row.barcode) barcodeMap.set(normalizeKey(row.barcode), row);
      if (row.name) nameMap.set(normalizeKey(row.name), row);
    }

    // Track intra-batch duplicates as well
    const batchSkus = new Set();
    const batchBarcodes = new Set();
    const batchNames = new Set();

    const categoriesToCreate = [];
    const seenNewCategories = new Set();
    const validatedItems = [];
    const validationErrors = [];
    const skippedItems = [];
    const toInsert = [];
    const toUpdate = [];

    let placeholderCostCount = 0;
    let nullBarcodeCount = 0;

    // 2. Validate & classify every row
    for (let i = 0; i < products.length; i++) {
      const checked = validateCatalogItem(products[i], i);
      if (checked.errors.length > 0) {
        validationErrors.push({
          row: checked.row,
          sku: checked.data.sku || null,
          name: checked.data.name || null,
          errors: checked.errors,
        });
        continue;
      }

      const d = checked.data;
      const skuKey = normalizeKey(d.sku);
      const nameKey = normalizeKey(d.name);
      const barcodeKey = d.barcode ? normalizeKey(d.barcode) : null;

      // Intra-batch duplicate checks
      if (batchSkus.has(skuKey)) {
        skippedItems.push({ row: checked.row, sku: d.sku, name: d.name, reason: "duplicate_sku_in_batch" });
        continue;
      }
      if (barcodeKey && batchBarcodes.has(barcodeKey)) {
        skippedItems.push({ row: checked.row, sku: d.sku, name: d.name, reason: "duplicate_barcode_in_batch" });
        continue;
      }
      if (batchNames.has(nameKey)) {
        skippedItems.push({ row: checked.row, sku: d.sku, name: d.name, reason: "duplicate_name_in_batch" });
        continue;
      }

      // Existing DB duplicate checks
      const existingBySku = skuMap.get(skuKey) || null;
      const existingByBarcode = barcodeKey ? barcodeMap.get(barcodeKey) || null : null;
      const existingByName = nameMap.get(nameKey) || null;

      if (existingBySku) {
        if (duplicateStrategy === "update" && existingBySku.is_active === 1) {
          // Ensure updating by SKU won't collide with a *different* product's barcode or name
          if (existingByBarcode && existingByBarcode.id !== existingBySku.id) {
            skippedItems.push({
              row: checked.row,
              sku: d.sku,
              name: d.name,
              reason: "duplicate_barcode_conflict",
              matchedId: existingByBarcode.id,
            });
            continue;
          }
          if (existingByName && existingByName.id !== existingBySku.id) {
            skippedItems.push({
              row: checked.row,
              sku: d.sku,
              name: d.name,
              reason: "duplicate_name_conflict",
              matchedId: existingByName.id,
            });
            continue;
          }
          batchSkus.add(skuKey);
          if (barcodeKey) batchBarcodes.add(barcodeKey);
          batchNames.add(nameKey);
          toUpdate.push({ row: checked.row, existing: existingBySku, data: d });
          if (d.costPriceIsPlaceholder) placeholderCostCount++;
          if (d.barcode === null) nullBarcodeCount++;
          validatedItems.push({ ...d, action: "update" });
          continue;
        }

        skippedItems.push({
          row: checked.row,
          sku: d.sku,
          name: d.name,
          reason: existingBySku.is_active === 1 ? "duplicate_sku" : "duplicate_sku_inactive",
          matchedId: existingBySku.id,
        });
        continue;
      }

      if (existingByBarcode) {
        skippedItems.push({
          row: checked.row,
          sku: d.sku,
          name: d.name,
          reason: "duplicate_barcode",
          matchedId: existingByBarcode.id,
        });
        continue;
      }

      if (existingByName) {
        skippedItems.push({
          row: checked.row,
          sku: d.sku,
          name: d.name,
          reason: "duplicate_name",
          matchedId: existingByName.id,
        });
        continue;
      }

      batchSkus.add(skuKey);
      if (barcodeKey) batchBarcodes.add(barcodeKey);
      batchNames.add(nameKey);

      if (d.categoryName) {
        const catKey = normalizeKey(d.categoryName);
        if (!categoryMap.has(catKey) && !seenNewCategories.has(catKey)) {
          seenNewCategories.add(catKey);
          categoriesToCreate.push(d.categoryName);
        }
      }

      if (d.costPriceIsPlaceholder) placeholderCostCount++;
      if (d.barcode === null) nullBarcodeCount++;

      toInsert.push({ row: checked.row, data: d });
      validatedItems.push({ ...d, action: "insert" });
    }

    // Also include categories needed by update rows
    for (const u of toUpdate) {
      if (u.data.categoryName) {
        const catKey = normalizeKey(u.data.categoryName);
        if (!categoryMap.has(catKey) && !seenNewCategories.has(catKey)) {
          seenNewCategories.add(catKey);
          categoriesToCreate.push(u.data.categoryName);
        }
      }
    }

    let categoriesCreatedCount = 0;
    let insertedCount = 0;
    let updatedCount = 0;

    // 3. Execute writes ONLY when dryRun === false
    if (!dryRun) {
      for (const catName of categoriesToCreate) {
        const [catRes] = await db.query(
          "INSERT INTO categories (name, description) VALUES (?, ?)",
          [catName, "Verified KenaBecha FMCG retail category"]
        );
        categoryMap.set(normalizeKey(catName), catRes.insertId);
        categoriesCreatedCount++;
      }

      for (const item of toInsert) {
        const d = item.data;
        const categoryId = d.categoryName ? categoryMap.get(normalizeKey(d.categoryName)) ?? null : null;
        await db.query(
          `INSERT INTO products
            (category_id, name, sku, barcode, description, cost_price, selling_price, stock_quantity, min_stock_level, unit, is_active)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
          [
            categoryId,
            d.name,
            d.sku,
            d.barcode,
            d.description,
            d.cost_price,
            d.selling_price,
            d.stock_quantity,
            d.min_stock_level,
            d.unit,
          ]
        );
        insertedCount++;
      }

      // Update existing active products while preserving existing stock_quantity (and non-zero cost / barcode)
      for (const item of toUpdate) {
        const d = item.data;
        const ex = item.existing;
        const categoryId = d.categoryName ? categoryMap.get(normalizeKey(d.categoryName)) ?? ex.category_id : ex.category_id;
        const resolvedCost =
          d.costPriceIsPlaceholder && Number(ex.cost_price) > 0
            ? Number(ex.cost_price)
            : d.cost_price;
        const resolvedBarcode = d.barcode !== null ? d.barcode : ex.barcode;

        await db.query(
          `UPDATE products
           SET category_id = ?, name = ?, barcode = ?, description = ?,
               cost_price = ?, selling_price = ?, unit = ?
           WHERE id = ? AND is_active = 1`,
          [
            categoryId,
            d.name,
            resolvedBarcode,
            d.description,
            resolvedCost,
            d.selling_price,
            d.unit,
            ex.id,
          ]
        );
        updatedCount++;
      }

      await db.commit();
      inTransaction = false;
    }

    return {
      dryRun,
      duplicateStrategy,
      totalReceived: products.length,
      categoriesToCreate,
      categoriesCreatedCount: dryRun ? 0 : categoriesCreatedCount,
      readyToInsertCount: toInsert.length,
      readyToUpdateCount: toUpdate.length,
      insertedCount: dryRun ? 0 : insertedCount,
      updatedCount: dryRun ? 0 : updatedCount,
      skippedCount: skippedItems.length,
      errorCount: validationErrors.length,
      placeholderCostCount,
      nullBarcodeCount,
      sampleItems: validatedItems.slice(0, 12).map((x) => ({
        action: x.action,
        sku: x.sku,
        name: x.name,
        brand: x.brand,
        category: x.categoryName || "Uncategorized",
        pack_size: x.pack_size,
        unit: x.unit,
        selling_price: x.selling_price,
        cost_price: x.cost_price,
        cost_price_is_placeholder: x.costPriceIsPlaceholder,
        barcode: x.barcode,
      })),
      skippedItems: skippedItems.slice(0, 50),
      errors: validationErrors.slice(0, 50),
    };
  } catch (error) {
    if (inTransaction) {
      try {
        await db.rollback();
      } catch {
        // Ignore rollback failure
      }
    }
    throw error;
  } finally {
    if (!dryRun && db && typeof db.release === "function") {
      db.release();
    }
  }
}
