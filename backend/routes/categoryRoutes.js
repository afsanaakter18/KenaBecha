import express from "express";
import pool from "../config/db.js";

const router = express.Router();

// GET /api/categories - return all categories sorted by name
router.get("/", async (req, res) => {
  try {
    const [rows] = await pool.query(
      "SELECT id, name, description, created_at FROM categories ORDER BY name ASC"
    );
    res.json({ success: true, count: rows.length, data: rows });
  } catch (error) {
    console.error("Get categories failed:", error.message);
    res.status(500).json({
      success: false,
      message: "Failed to fetch categories",
    });
  }
});

export default router;
