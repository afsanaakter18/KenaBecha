/**
 * Parse an uploaded JSON or CSV catalog file into normalized product records
 * without inventing missing barcodes, cost prices, or selling prices.
 */

function parseCsvRows(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let inQuotes = false;

  // Strip optional UTF-8 BOM
  const clean = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (inQuotes) {
      if (ch === '"' && clean[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\r') {
      // Skip CR in CRLF
    } else if (ch === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }

  return rows.filter((r) => r.some((val) => val.trim() !== ''));
}

function parseOptionalNumericCell(value) {
  const trimmed = String(value ?? '').trim();
  if (trimmed === '' || trimmed.toLowerCase() === 'null') return null;
  const num = Number(trimmed);
  return Number.isFinite(num) ? num : trimmed;
}

function parseCsvCatalog(text) {
  const rows = parseCsvRows(text);
  if (rows.length < 2) {
    throw new Error('CSV file must include a header row and at least one product row.');
  }

  const headers = rows[0].map((h) => h.trim());
  const records = [];

  for (let i = 1; i < rows.length; i++) {
    const values = rows[i];
    const obj = {};
    for (let c = 0; c < headers.length; c++) {
      const key = headers[c];
      if (!key) continue;
      const rawVal = values[c] !== undefined ? values[c].trim() : '';

      if (key === 'barcode') {
        obj[key] = rawVal === '' || rawVal.toLowerCase() === 'null' ? null : rawVal;
      } else if (
        key === 'selling_price' ||
        key === 'cost_price' ||
        key === 'stock_quantity' ||
        key === 'min_stock_level'
      ) {
        obj[key] = parseOptionalNumericCell(rawVal);
      } else {
        obj[key] = rawVal === '' || rawVal.toLowerCase() === 'null' ? null : rawVal;
      }
    }
    records.push(obj);
  }

  return records;
}

export async function parseCatalogFile(file) {
  if (!file) {
    throw new Error('Please choose a JSON or CSV catalog file.');
  }

  const fileName = file.name.toLowerCase();
  const text = await file.text();

  if (fileName.endsWith('.json')) {
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch {
      throw new Error('Invalid JSON file. Please upload a valid JSON array of products.');
    }
    const items = Array.isArray(parsed) ? parsed : parsed?.products;
    if (!Array.isArray(items) || items.length === 0) {
      throw new Error('JSON file must contain a non-empty array of product records.');
    }
    return items;
  }

  if (fileName.endsWith('.csv')) {
    return parseCsvCatalog(text);
  }

  throw new Error('Unsupported file format. Please upload a .json or .csv file.');
}
