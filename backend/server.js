import express from "express";
import cors from "cors";
import pool from "./config/db.js";

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());

// Health check endpoint
app.get("/api/health", (req, res) => {
  res.json({
    success: true,
    message: "KenaBecha API is running",
  });
});

// Database connection test endpoint
app.get("/api/db-test", async (req, res) => {
  try {
    const [rows] = await pool.query(
      "SELECT 1 AS result, DATABASE() AS databaseName"
    );

    res.json({
      success: true,
      message: "MySQL database connected successfully",
      database: rows[0]?.databaseName,
    });
  } catch (error) {
    console.error("Database connection test failed:", error.message);

    res.status(500).json({
      success: false,
      message: "Failed to connect to MySQL database",
      error: error.code || "DATABASE_CONNECTION_ERROR",
    });
  }
});

// Start the server
app.listen(PORT, () => {
  console.log(`KenaBecha server is running on http://localhost:${PORT}`);
});
