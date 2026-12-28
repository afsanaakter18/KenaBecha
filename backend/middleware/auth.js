import jwt from "jsonwebtoken";
import pool from "../config/db.js";

const JWT_SECRET = process.env.JWT_SECRET || "dev-only-change-jwt-secret-in-production";

export const ALL_ROLES = [
  "super_admin",
  "admin",
  "manager",
  "cashier",
  "inventory_staff",
  "accountant",
];

export function signToken(user, jti) {
  return jwt.sign(
    {
      sub: user.id,
      role: user.role,
      name: user.name,
      email: user.email,
      jti,
    },
    JWT_SECRET,
    { expiresIn: "12h" }
  );
}

export async function logAudit({ userId = null, action, entityType = null, entityId = null, details = null, ip = null }) {
  try {
    await pool.query(
      `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [userId, action, entityType, entityId, details ? String(details).slice(0, 2000) : null, ip]
    );
  } catch (err) {
    console.error("Audit log insert failed:", err.message);
  }
}

export async function requireAuth(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : null;
  if (!token) {
    return res.status(401).json({ success: false, message: "Authentication required" });
  }

  try {
    const payload = jwt.verify(token, JWT_SECRET);
    const [sessions] = await pool.query(
      `SELECT id, user_id, revoked_at, expires_at
       FROM user_sessions
       WHERE token_jti = ? AND user_id = ?`,
      [payload.jti, payload.sub]
    );
    if (sessions.length === 0 || sessions[0].revoked_at !== null) {
      return res.status(401).json({ success: false, message: "Session expired or logged out" });
    }

    const [users] = await pool.query(
      `SELECT id, name, email, role, is_active FROM users WHERE id = ?`,
      [payload.sub]
    );
    if (users.length === 0 || Number(users[0].is_active) !== 1) {
      return res.status(401).json({ success: false, message: "Account is inactive or not found" });
    }

    req.user = users[0];
    req.tokenJti = payload.jti;
    return next();
  } catch {
    return res.status(401).json({ success: false, message: "Invalid or expired token" });
  }
}

export function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, message: "Authentication required" });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ success: false, message: "You do not have permission for this action" });
    }
    return next();
  };
}

export function requireMethodRole(readRoles, writeRoles) {
  const safeMethods = new Set(["GET", "HEAD", "OPTIONS"]);
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, message: "Authentication required" });
    }
    const allowed = safeMethods.has(req.method) ? readRoles : writeRoles;
    if (!allowed.includes(req.user.role)) {
      return res.status(403).json({ success: false, message: "You do not have permission for this operation" });
    }
    return next();
  };
}
