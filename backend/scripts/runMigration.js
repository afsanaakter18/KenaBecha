import fs from "fs";
import pool from "../config/db.js";

const file = process.argv[2] || "backend/migrations/001_auth_rbac_audit.sql";
const raw = fs.readFileSync(file, "utf8");
const cleaned = raw
  .split("\n")
  .filter((line) => !line.trim().startsWith("--"))
  .join("\n");

const statements = cleaned
  .split(";")
  .map((s) => s.trim())
  .filter(Boolean);

try {
  for (const stmt of statements) {
    await pool.query(stmt);
  }
  const [u] = await pool.query("DESCRIBE users");
  const [s] = await pool.query("SHOW TABLES LIKE 'user_sessions'");
  const [a] = await pool.query("SHOW TABLES LIKE 'audit_logs'");
  console.log("Migration applied successfully.");
  console.log("users.role:", u.find((r) => r.Field === "role")?.Type);
  console.log("user_sessions exists:", s.length > 0);
  console.log("audit_logs exists:", a.length > 0);
} catch (err) {
  console.error("Migration failed:", err.message);
  process.exit(1);
} finally {
  await pool.end();
}
