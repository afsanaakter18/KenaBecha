import pool from "../config/db.js";

const [[dbRow]] = await pool.query("SELECT DATABASE() AS db");
if (dbRow?.db !== "kenabecha_demo") {
  console.error(`ABORT: Expected database 'kenabecha_demo', got '${dbRow?.db}'.`);
  await pool.end();
  process.exit(1);
}

const CATEGORIES = [
  "Rice, Flour & Staples",
  "Spices, Salt & Sugar",
  "Edible Oil & Ghee",
  "Dairy & Eggs",
  "Beverages & Water",
  "Biscuits & Snacks",
  "Noodles & Packaged",
  "Personal Care",
  "Baby Care",
  "Household Cleaning",
];

const BRANDS = [
  "ACI Pure", "Teer", "Fresh", "Rupchanda", "Radhuni", "Pran", "Aarong",
  "Dano", "Ispahani", "Olympic", "Maggi", "Unilever", "Dettol", "Wheel",
  "Square", "Bashundhara", "Meghna", "Sajeeb", "Pusti", "Lifebuoy",
];

const ITEMS = [
  "Miniket Rice 5kg", "Nazirshail Rice 5kg", "Atta 2kg", "Maida 1kg", "Moshur Dal 1kg",
  "Turmeric Powder 200g", "Chili Powder 200g", "Iodized Salt 1kg", "Sugar 1kg", "Cumin 100g",
  "Soybean Oil 1L", "Soybean Oil 2L", "Mustard Oil 500ml", "Pure Ghee 200g", "Sunflower Oil 1L",
  "Full Cream Milk 500g", "UHT Milk 1L", "Liquid Milk 500ml", "Eggs 12pcs", "Condensed Milk 397g",
  "Black Tea 200g", "Tea Bags 50s", "Mineral Water 500ml", "Mango Juice 250ml", "Cola 500ml",
  "Energy Biscuit 150g", "Salted Cracker 200g", "Potato Chips 25g", "Chanachur 300g", "Toast Biscuit 250g",
  "Instant Noodles 8pk", "Pasta 400g", "Vermicelli 200g", "Tomato Sauce 340g", "Jam 250g",
  "Bath Soap 100g", "Shampoo 180ml", "Toothpaste 100g", "Face Wash 100ml", "Coconut Oil 200ml",
  "Baby Lotion 100ml", "Baby Soap 75g", "Baby Powder 200g", "Baby Shampoo 100ml", "Diapers Pack",
  "Detergent Powder 1kg", "Dishwash Liquid 500ml", "Laundry Soap 100g", "Floor Cleaner 500ml", "Handwash 200ml",
];

const FIRST_NAMES = ["Rahim", "Karim", "Sadia", "Fatima", "Nusrat", "Tanvir", "Arif", "Shakib", "Rina", "Mizan", "Tariq", "Jahan", "Sabbir", "Farhana", "Imran", "Nadia", "Kamrul", "Sumon", "Mim", "Hasan"];
const LAST_NAMES = ["Ahmed", "Islam", "Hossain", "Chowdhury", "Akter", "Rahman", "Khan", "Uddin", "Sarker", "Begum"];
const AREAS = ["Mirpur", "Dhanmondi", "Uttara", "Mohammadpur", "Gulshan", "Banani", "Badda", "Motijheel", "Khilgaon", "Wari"];

const round = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

try {
  // 1. Ensure 10 categories
  for (const name of CATEGORIES) {
    const [exists] = await pool.query("SELECT id FROM categories WHERE name = ?", [name]);
    if (exists.length === 0) {
      await pool.query("INSERT INTO categories (name) VALUES (?)", [name]);
    }
  }
  const [catRows] = await pool.query("SELECT id FROM categories ORDER BY id ASC LIMIT 10");
  const catIds = catRows.map((c) => c.id);

  // 2. Ensure 180 products (12 low-stock, 5 out-of-stock)
  for (let i = 1; i <= 180; i++) {
    const sku = `BD-DEMO-${String(i).padStart(3, "0")}`;
    const [exists] = await pool.query("SELECT id FROM products WHERE sku = ?", [sku]);
    if (exists.length > 0) continue;

    const brand = BRANDS[i % BRANDS.length];
    const baseItem = ITEMS[i % ITEMS.length];
    const name = `${brand} ${baseItem} #${i}`;
    const catId = catIds[(i - 1) % catIds.length];
    const cost = 40 + ((i * 17) % 360);
    const sell = round(cost * (1.12 + ((i % 5) * 0.03)));
    const minStock = 10;
    let stock = 25 + ((i * 7) % 80);
    if (i <= 5) stock = 0; // 5 out-of-stock
    else if (i <= 17) stock = 1 + (i % minStock); // 12 low-stock

    await pool.query(
      `INSERT INTO products (category_id, name, sku, barcode, unit, cost_price, selling_price, stock_quantity, min_stock_level, is_active)
       VALUES (?, ?, ?, ?, 'pcs', ?, ?, ?, ?, 1)`,
      [catId, name, sku, `89010000${String(i).padStart(4, "0")}`, cost, sell, stock, minStock]
    );
  }
  const [products] = await pool.query("SELECT id, name, cost_price, selling_price FROM products ORDER BY id ASC");

  // 3. Ensure 50 fictional customers
  for (let i = 1; i <= 50; i++) {
    const phone = `01700-${String(100000 + i)}`;
    const [exists] = await pool.query("SELECT id FROM customers WHERE phone = ?", [phone]);
    if (exists.length > 0) continue;
    const name = `${FIRST_NAMES[i % FIRST_NAMES.length]} ${LAST_NAMES[(i * 3) % LAST_NAMES.length]}`;
    await pool.query(
      `INSERT INTO customers (name, phone, email, address) VALUES (?, ?, ?, ?)`,
      [name, phone, `customer${i}@demo.local`, `${AREAS[i % AREAS.length]}, Dhaka`]
    );
  }
  const [customers] = await pool.query("SELECT id FROM customers ORDER BY id ASC LIMIT 50");

  // 4. Ensure 15 fictional suppliers
  for (let i = 1; i <= 15; i++) {
    const phone = `01800-${String(200000 + i)}`;
    const [exists] = await pool.query("SELECT id FROM suppliers WHERE phone = ?", [phone]);
    if (exists.length > 0) continue;
    const company = `${BRANDS[i % BRANDS.length]} Distribution Ltd.`;
    await pool.query(
      `INSERT INTO suppliers (name, company_name, phone, email, address) VALUES (?, ?, ?, ?, ?)`,
      [`Distributor ${i}`, company, phone, `supplier${i}@demo.local`, `${AREAS[i % AREAS.length]}, Dhaka`]
    );
  }
  const [suppliers] = await pool.query("SELECT id FROM suppliers ORDER BY id ASC LIMIT 15");

  // 5. Ensure 40 purchases (with purchase_items, payments & stock_movements)
  const [[poCnt]] = await pool.query("SELECT COUNT(*) AS cnt FROM purchases WHERE purchase_number LIKE 'PO-DEMO-%'");
  for (let i = Number(poCnt.cnt) + 1; i <= 40; i++) {
    const poNum = `PO-DEMO-${String(i).padStart(4, "0")}`;
    const sup = suppliers[i % suppliers.length];
    const prod = products[i % products.length];
    const qty = 10 + (i % 20);
    const unitCost = round(prod.cost_price);
    const total = round(qty * unitCost);
    const paid = i % 3 === 0 ? 0 : i % 3 === 1 ? round(total * 0.5) : total;
    const due = round(total - paid);
    const status = due === 0 ? "paid" : paid > 0 ? "partial" : "pending";
    const daysAgo = (i * 2) % 85;

    const [poRes] = await pool.query(
      `INSERT INTO purchases (supplier_id, purchase_number, total_amount, amount_paid, due_amount, status, purchase_date)
       VALUES (?, ?, ?, ?, ?, ?, DATE_SUB(NOW(), INTERVAL ? DAY))`,
      [sup.id, poNum, total, paid, due, status, daysAgo]
    );
    await pool.query(
      `INSERT INTO purchase_items (purchase_id, product_id, quantity, unit_cost, line_total)
       VALUES (?, ?, ?, ?, ?)`,
      [poRes.insertId, prod.id, qty, unitCost, total]
    );
    await pool.query(
      `INSERT INTO stock_movements (product_id, movement_type, quantity, reference_type, reference_id, note, user_id)
       VALUES (?, 'purchase', ?, 'purchase', ?, ?, NULL)`,
      [prod.id, qty, poRes.insertId, `Seed ${poNum}`]
    );
    if (paid > 0) {
      await pool.query(
        `INSERT INTO payments (supplier_id, purchase_id, payment_type, amount, payment_method, reference_number)
         VALUES (?, ?, 'supplier_payment', ?, 'cash', ?)`,
        [sup.id, poRes.insertId, paid, `REF-${poNum}`]
      );
    }
  }

  // 6. Ensure 300 sales across last 90 days (15 customers with outstanding dues)
  const [[saleCnt]] = await pool.query("SELECT COUNT(*) AS cnt FROM sales WHERE invoice_number LIKE 'KB-DEMO-%'");
  const methods = ["cash", "bkash", "nagad", "card"];
  for (let i = Number(saleCnt.cnt) + 1; i <= 300; i++) {
    const inv = `KB-DEMO-${String(i).padStart(4, "0")}`;
    const cust = customers[(i - 1) % customers.length];
    const prod = products[(i * 3) % products.length];
    const qty = 1 + (i % 4);
    const unitPrice = round(prod.selling_price);
    const unitCost = round(prod.cost_price);
    const subtotal = round(qty * unitPrice);
    const tax = Math.round(subtotal * 0.05);
    const total = round(subtotal + tax);
    const isDueSale = i <= 15; // exactly 15 distinct customers with due
    const method = isDueSale ? "baki" : methods[i % methods.length];
    const paid = isDueSale ? (i % 2 === 0 ? round(total * 0.4) : 0) : total;
    const due = round(total - paid);
    const status = due === 0 ? "paid" : paid > 0 ? "partial" : "pending";
    const daysAgo = (i * 7) % 90;

    const [sRes] = await pool.query(
      `INSERT INTO sales (invoice_number, customer_id, subtotal, discount, tax, total_amount, amount_paid, due_amount, payment_method, status, sale_date)
       VALUES (?, ?, ?, 0, ?, ?, ?, ?, ?, ?, DATE_SUB(NOW(), INTERVAL ? DAY))`,
      [inv, cust.id, subtotal, tax, total, paid, due, method, status, daysAgo]
    );
    await pool.query(
      `INSERT INTO sale_items (sale_id, product_id, product_name, quantity, unit_price, cost_price, discount, line_total)
       VALUES (?, ?, ?, ?, ?, ?, 0, ?)`,
      [sRes.insertId, prod.id, prod.name, qty, unitPrice, unitCost, subtotal]
    );
    await pool.query(
      `INSERT INTO stock_movements (product_id, movement_type, quantity, reference_type, reference_id, note, user_id)
       VALUES (?, 'sale', ?, 'sale', ?, ?, NULL)`,
      [prod.id, -qty, sRes.insertId, `Seed ${inv}`]
    );
    if (paid > 0) {
      await pool.query(
        `INSERT INTO payments (customer_id, sale_id, payment_type, amount, payment_method, reference_number)
         VALUES (?, ?, 'customer_payment', ?, ?, ?)`,
        [cust.id, sRes.insertId, paid, method === "baki" ? "cash" : method, `REF-${inv}`]
      );
    }
  }

  // 7. Ensure 10 valid sales returns
  const [[retCnt]] = await pool.query("SELECT COUNT(*) AS cnt FROM sale_returns WHERE return_number LIKE 'RET-DEMO-%'");
  if (Number(retCnt.cnt) < 10) {
    const [eligible] = await pool.query(
      `SELECT s.id AS sale_id, si.id AS sale_item_id, si.product_id, si.unit_price
       FROM sales s
       INNER JOIN sale_items si ON si.sale_id = s.id
       WHERE s.invoice_number LIKE 'KB-DEMO-%'
       ORDER BY s.id DESC
       LIMIT 10`
    );
    for (let i = Number(retCnt.cnt); i < eligible.length; i++) {
      const e = eligible[i];
      const retNum = `RET-DEMO-${String(i + 1).padStart(3, "0")}`;
      const [rRes] = await pool.query(
        `INSERT INTO sale_returns (sale_id, return_number, refund_amount, due_adjusted, refund_method, reason)
         VALUES (?, ?, ?, 0, 'cash', 'Demo sample return')`,
        [e.sale_id, retNum, e.unit_price]
      );
      await pool.query(
        `INSERT INTO sale_return_items (return_id, sale_item_id, product_id, quantity, unit_price, refund_amount, item_condition)
         VALUES (?, ?, ?, 1, ?, ?, 'good')`,
        [rRes.insertId, e.sale_item_id, e.product_id, e.unit_price, e.unit_price]
      );
      await pool.query(
        `INSERT INTO stock_movements (product_id, movement_type, quantity, reference_type, reference_id, note, user_id)
         VALUES (?, 'return', 1, 'sale_return', ?, ?, NULL)`,
        [e.product_id, rRes.insertId, `Seed ${retNum}`]
      );
    }
  }

  // Final verification counts
  const [[counts]] = await pool.query(`
    SELECT
      (SELECT COUNT(*) FROM categories) AS categories,
      (SELECT COUNT(*) FROM products) AS products,
      (SELECT COUNT(*) FROM products WHERE stock_quantity = 0) AS out_of_stock,
      (SELECT COUNT(*) FROM products WHERE stock_quantity > 0 AND stock_quantity <= min_stock_level) AS low_stock,
      (SELECT COUNT(*) FROM customers) AS customers,
      (SELECT COUNT(*) FROM suppliers) AS suppliers,
      (SELECT COUNT(*) FROM purchases) AS purchases,
      (SELECT COUNT(*) FROM sales) AS sales,
      (SELECT COUNT(DISTINCT customer_id) FROM sales WHERE due_amount > 0) AS due_customers,
      (SELECT COUNT(*) FROM sale_returns) AS returns_count
  `);
  console.log("DEMO SEED VERIFIED ON kenabecha_demo:", counts);
} finally {
  await pool.end();
}
