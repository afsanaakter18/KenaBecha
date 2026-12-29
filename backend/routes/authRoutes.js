import express from "express";
import crypto from "crypto";
import bcrypt from "bcryptjs";
import pool from "../config/db.js";
import { ALL_ROLES, logAudit, requireAuth, requireRole, signToken } from "../middleware/auth.js";

const router = express.Router();

// POST /api/auth/login
router.post("/login", async (req, res) => {
  const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
  const password = typeof req.body?.password === "string" ? req.body.password : "";

  if (!email || !password) {
    return res.status(400).json({ success: false, message: "Email and password are required" });
  }

  try {
    const [rows] = await pool.query(
      `SELECT id, name, email, password_hash, role, is_active FROM users WHERE LOWER(email) = ?`,
      [email]
    );
    if (rows.length === 0) {
      await logAudit({ action: "login_failed", details: `Unknown email: ${email}`, ip: req.ip });
      return res.status(401).json({ success: false, message: "Invalid email or password" });
    }

    const user = rows[0];
    if (Number(user.is_active) !== 1) {
      await logAudit({ userId: user.id, action: "login_blocked_inactive", ip: req.ip });
      return res.status(403).json({ success: false, message: "Account is deactivated" });
    }

    const match = await bcrypt.compare(password, user.password_hash);
    if (!match) {
      await logAudit({ userId: user.id, action: "login_failed", details: "Wrong password", ip: req.ip });
      return res.status(401).json({ success: false, message: "Invalid email or password" });
    }

    const jti = crypto.randomBytes(24).toString("hex");
    const expiresAt = new Date(Date.now() + 12 * 60 * 60 * 1000);
    await pool.query(
      `INSERT INTO user_sessions (user_id, token_jti, expires_at) VALUES (?, ?, ?)`,
      [user.id, jti, expiresAt]
    );

    const token = signToken(user, jti);
    await logAudit({ userId: user.id, action: "login_success", entityType: "user", entityId: user.id, ip: req.ip });

    return res.json({
      success: true,
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    console.error("Login failed:", error.message);
    return res.status(500).json({ success: false, message: "Login failed" });
  }
});

// POST /api/auth/demo-login - Enabled ONLY when DEMO_MODE=true and DEMO_USER_EMAIL is set
router.post("/demo-login", async (req, res) => {
  if (process.env.DEMO_MODE !== "true" || !process.env.DEMO_USER_EMAIL) {
    return res.status(403).json({
      success: false,
      message: "Demo mode is not enabled on this server",
    });
  }

  const demoEmail = process.env.DEMO_USER_EMAIL.trim().toLowerCase();
  try {
    const [rows] = await pool.query(
      `SELECT id, name, email, role, is_active FROM users WHERE LOWER(email) = ?`,
      [demoEmail]
    );
    if (rows.length === 0 || Number(rows[0].is_active) !== 1) {
      return res.status(404).json({
        success: false,
        message: "Demo account is unavailable",
      });
    }

    const user = rows[0];
    // Never allow demo login to issue a Super Admin or Admin session
    if (user.role === "super_admin" || user.role === "admin") {
      return res.status(403).json({
        success: false,
        message: "Demo account must use a limited non-admin role",
      });
    }

    const jti = crypto.randomBytes(24).toString("hex");
    const expiresAt = new Date(Date.now() + 2 * 60 * 60 * 1000);
    await pool.query(
      `INSERT INTO user_sessions (user_id, token_jti, expires_at) VALUES (?, ?, ?)`,
      [user.id, jti, expiresAt]
    );

    const token = signToken(user, jti);
    await logAudit({
      userId: user.id,
      action: "demo_login",
      entityType: "user",
      entityId: user.id,
      ip: req.ip,
    });

    return res.json({
      success: true,
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    console.error("Demo login failed:", error.message);
    return res.status(500).json({ success: false, message: "Demo login failed" });
  }
});

// POST /api/auth/logout
router.post("/logout", requireAuth, async (req, res) => {
  try {
    await pool.query(
      `UPDATE user_sessions SET revoked_at = NOW() WHERE token_jti = ?`,
      [req.tokenJti]
    );
    await logAudit({ userId: req.user.id, action: "logout", entityType: "user", entityId: req.user.id, ip: req.ip });
    return res.json({ success: true, message: "Logged out successfully" });
  } catch (error) {
    console.error("Logout failed:", error.message);
    return res.status(500).json({ success: false, message: "Logout failed" });
  }
});

// GET /api/auth/me
router.get("/me", requireAuth, (req, res) => {
  return res.json({ success: true, user: req.user });
});

// GET /api/auth/users - Staff list (Super Admin & Admin only)
router.get("/users", requireAuth, requireRole("super_admin", "admin"), async (_req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT id, name, email, role, is_active, created_at FROM users ORDER BY id ASC`
    );
    return res.json({ success: true, data: rows });
  } catch (error) {
    console.error("List users failed:", error.message);
    return res.status(500).json({ success: false, message: "Failed to load staff users" });
  }
});

// POST /api/auth/users - Create staff account (prevents privilege escalation)
router.post("/users", requireAuth, requireRole("super_admin", "admin"), async (req, res) => {
  const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
  const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
  const password = typeof req.body?.password === "string" ? req.body.password : "";
  const role = typeof req.body?.role === "string" ? req.body.role.trim().toLowerCase() : "cashier";

  if (!name || !email || password.length < 8) {
    return res.status(400).json({
      success: false,
      message: "Name, valid email, and password (min 8 chars) are required",
    });
  }
  if (!ALL_ROLES.includes(role)) {
    return res.status(400).json({ success: false, message: "Invalid role" });
  }
  if (role === "super_admin" && req.user.role !== "super_admin") {
    return res.status(403).json({
      success: false,
      message: "Only Super Admin can create another Super Admin",
    });
  }

  try {
    const hash = await bcrypt.hash(password, 12);
    const [result] = await pool.query(
      `INSERT INTO users (name, email, password_hash, role, is_active) VALUES (?, ?, ?, ?, 1)`,
      [name.slice(0, 100), email.slice(0, 150), hash, role]
    );
    await logAudit({
      userId: req.user.id,
      action: "staff_created",
      entityType: "user",
      entityId: result.insertId,
      details: `Created ${email} (${role})`,
      ip: req.ip,
    });
    return res.status(201).json({
      success: true,
      message: "Staff account created",
      data: { id: result.insertId, name, email, role, is_active: 1 },
    });
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ success: false, message: "Email already exists" });
    }
    console.error("Create user failed:", error.message);
    return res.status(500).json({ success: false, message: "Failed to create staff account" });
  }
});

// PATCH /api/auth/users/:id - Update role or active status
router.patch("/users/:id", requireAuth, requireRole("super_admin", "admin"), async (req, res) => {
  const targetId = Number(req.params.id);
  if (!Number.isInteger(targetId) || targetId <= 0) {
    return res.status(400).json({ success: false, message: "Invalid user id" });
  }

  try {
    const [existingRows] = await pool.query("SELECT id, role, is_active FROM users WHERE id = ?", [targetId]);
    if (existingRows.length === 0) {
      return res.status(404).json({ success: false, message: "User not found" });
    }
    const target = existingRows[0];

    if (target.role === "super_admin" && req.user.role !== "super_admin") {
      return res.status(403).json({ success: false, message: "Only Super Admin can modify a Super Admin" });
    }

    const nextRole = req.body?.role ? String(req.body.role).trim().toLowerCase() : target.role;
    if (!ALL_ROLES.includes(nextRole)) {
      return res.status(400).json({ success: false, message: "Invalid role" });
    }
    if (nextRole === "super_admin" && req.user.role !== "super_admin") {
      return res.status(403).json({ success: false, message: "Only Super Admin can assign Super Admin role" });
    }

    const nextActive = req.body?.is_active !== undefined ? (req.body.is_active ? 1 : 0) : target.is_active;
    if (targetId === req.user.id && nextActive === 0) {
      return res.status(400).json({ success: false, message: "You cannot deactivate your own account" });
    }

    await pool.query("UPDATE users SET role = ?, is_active = ? WHERE id = ?", [nextRole, nextActive, targetId]);
    if (nextActive === 0) {
      await pool.query("UPDATE user_sessions SET revoked_at = NOW() WHERE user_id = ? AND revoked_at IS NULL", [targetId]);
    }
    await logAudit({
      userId: req.user.id,
      action: "staff_updated",
      entityType: "user",
      entityId: targetId,
      details: `role=${nextRole}, is_active=${nextActive}`,
      ip: req.ip,
    });

    return res.json({ success: true, message: "Staff account updated" });
  } catch (error) {
    console.error("Update user failed:", error.message);
    return res.status(500).json({ success: false, message: "Failed to update staff account" });
  }
});

// GET /api/auth/audit-logs - Audit logs (Super Admin & Admin)
router.get("/audit-logs", requireAuth, requireRole("super_admin", "admin"), async (_req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT a.*, u.name AS user_name, u.role AS user_role
       FROM audit_logs a
       LEFT JOIN users u ON u.id = a.user_id
       ORDER BY a.created_at DESC, a.id DESC
       LIMIT 100`
    );
    return res.json({ success: true, data: rows });
  } catch (error) {
    console.error("Load audit logs failed:", error.message);
    return res.status(500).json({ success: false, message: "Failed to load audit logs" });
  }
});

export default router;
