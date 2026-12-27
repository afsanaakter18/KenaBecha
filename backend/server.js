import express from "express";
import cors from "cors";
import pool from "./config/db.js";
import productRoutes from "./routes/productRoutes.js";
import categoryRoutes from "./routes/categoryRoutes.js";
import inventoryRoutes from "./routes/inventoryRoutes.js";
import salesRoutes from "./routes/salesRoutes.js";

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json({ limit: "2mb" }));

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

// Product, category, inventory & sales routes
app.use("/api/products", productRoutes);
app.use("/api/categories", categoryRoutes);
app.use("/api/inventory", inventoryRoutes);
app.use("/api/sales", salesRoutes);

// Handle invalid JSON request bodies consistently
app.use((err, req, res, next) => {
  if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
    return res.status(400).json({
      success: false,
      message: "Invalid JSON payload",
    });
  }
  next(err);
});

// Start the server
app.listen(PORT, () => {
  console.log(`KenaBecha server is running on http://localhost:${PORT}`);
});
