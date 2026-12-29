import crypto from "crypto";
import fs from "fs";
import mysql from "mysql2/promise";
import bcrypt from "bcryptjs";

const DB_HOST = process.env.DB_HOST || "localhost";
const ROOT_USER = process.env.DB_USER;
const ROOT_PASS = process.env.DB_PASSWORD;
const SOURCE_DB = process.env.DB_NAME || "kenabecha_db";
const DEMO_DB = "kenabecha_demo";
const DEMO_USER = "kenabecha_demo_app";
const DEMO_EMAIL = "demo@kenabecha.com";

const demoDbPass = crypto.randomBytes(18).toString("base64url");
const demoJwtSecret = crypto.randomBytes(48).toString("hex");
const demoAccountPass = crypto.randomBytes(18).toString("base64url");

const conn = await mysql.createConnection({
  host: DB_HOST,
  user: ROOT_USER,
  password: ROOT_PASS,
  multipleStatements: true,
});

try {
  await conn.query(`CREATE DATABASE IF NOT EXISTS \`${DEMO_DB}\``);

  const [tables] = await conn.query(
    `SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA = ? AND TABLE_TYPE = 'BASE TABLE'`,
    [SOURCE_DB]
  );

  await conn.query(`SET FOREIGN_KEY_CHECKS = 0`);
  for (const row of tables) {
    const tbl = row.TABLE_NAME;
    const [[createRow]] = await conn.query(`SHOW CREATE TABLE \`${SOURCE_DB}\`.\`${tbl}\``);
    const createSql = createRow["Create Table"].replace(
      `CREATE TABLE \`${tbl}\``,
      `CREATE TABLE IF NOT EXISTS \`${DEMO_DB}\`.\`${tbl}\``
    );
    await conn.query(createSql);
  }
  await conn.query(`SET FOREIGN_KEY_CHECKS = 1`);

  // Create restricted MySQL user with access ONLY to kenabecha_demo
  await conn.query(
    `CREATE USER IF NOT EXISTS '${DEMO_USER}'@'localhost' IDENTIFIED BY ?`,
    [demoDbPass]
  );
  await conn.query(
    `ALTER USER '${DEMO_USER}'@'localhost' IDENTIFIED BY ?`,
    [demoDbPass]
  );
  await conn.query(`REVOKE ALL PRIVILEGES, GRANT OPTION FROM '${DEMO_USER}'@'localhost'`);
  await conn.query(
    `GRANT SELECT, INSERT, UPDATE, DELETE ON \`${DEMO_DB}\`.* TO '${DEMO_USER}'@'localhost'`
  );
  await conn.query(`FLUSH PRIVILEGES`);

  // Seed fictional demo data inside kenabecha_demo only
  await conn.query(`USE \`${DEMO_DB}\``);
  const hash = await bcrypt.hash(demoAccountPass, 12);
  await conn.query(
    `INSERT INTO users (name, email, password_hash, role, is_active)
     VALUES ('Demo Manager', ?, ?, 'manager', 1)
     ON DUPLICATE KEY UPDATE role = 'manager', is_active = 1`,
    [DEMO_EMAIL, hash]
  );

  const [[catCnt]] = await conn.query(`SELECT COUNT(*) AS cnt FROM categories`);
  if (Number(catCnt.cnt) === 0) {
    await conn.query(`INSERT INTO categories (name) VALUES ('Groceries'), ('Beverages'), ('Household')`);
  }
  const [[firstCat]] = await conn.query(`SELECT id FROM categories ORDER BY id ASC LIMIT 1`);

  const [[prodCnt]] = await conn.query(`SELECT COUNT(*) AS cnt FROM products`);
  if (Number(prodCnt.cnt) === 0 && firstCat) {
    await conn.query(
      `INSERT INTO products (category_id, name, sku, barcode, unit, cost_price, selling_price, stock_quantity, min_stock_level, is_active)
       VALUES
       (?, 'Demo Rice 5kg', 'DEMO-RICE-5', '890000000001', 'bag', 320.00, 360.00, 40, 10, 1),
       (?, 'Demo Cooking Oil 1L', 'DEMO-OIL-1', '890000000002', 'bottle', 150.00, 175.00, 8, 10, 1),
       (?, 'Demo Tea Pack 200g', 'DEMO-TEA-200', '890000000003', 'pack', 90.00, 115.00, 0, 5, 1)`,
      [firstCat.id, firstCat.id, firstCat.id]
    );
  }

  const [[custCnt]] = await conn.query(`SELECT COUNT(*) AS cnt FROM customers`);
  if (Number(custCnt.cnt) === 0) {
    await conn.query(
      `INSERT INTO customers (name, phone, email, address)
       VALUES
       ('Sample Customer A', '01700-000001', 'cust.a@demo.local', 'Dhaka'),
       ('Sample Customer B', '01700-000002', 'cust.b@demo.local', 'Chattogram')`
    );
  }

  const [[supCnt]] = await conn.query(`SELECT COUNT(*) AS cnt FROM suppliers`);
  if (Number(supCnt.cnt) === 0) {
    await conn.query(
      `INSERT INTO suppliers (name, company_name, phone, email, address)
       VALUES ('Sample Distributor', 'Demo Supply Co.', '01800-000001', 'supply@demo.local', 'Dhaka')`
    );
  }

  // Write backend/.env.demo (never prints secrets)
  const envDemo = [
    `PORT=5001`,
    `DB_HOST=${DB_HOST}`,
    `DB_USER=${DEMO_USER}`,
    `DB_PASSWORD=${demoDbPass}`,
    `DB_NAME=${DEMO_DB}`,
    `JWT_SECRET=${demoJwtSecret}`,
    `CORS_ORIGIN=http://localhost:5173`,
    `DEMO_MODE=true`,
    `DEMO_USER_EMAIL=${DEMO_EMAIL}`,
    ``,
  ].join("\n");
  fs.writeFileSync("backend/.env.demo", envDemo, "utf8");

  console.log("Demo setup complete:", {
    database: DEMO_DB,
    tablesCloned: tables.length,
    restrictedUser: DEMO_USER,
    demoAccount: DEMO_EMAIL,
    demoRole: "manager",
    envFile: "backend/.env.demo",
  });
} finally {
  await conn.end();
}
