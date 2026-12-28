import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import pool from "./config/db.js";
import productRoutes from "./routes/productRoutes.js";
import categoryRoutes from "./routes/categoryRoutes.js";
import inventoryRoutes from "./routes/inventoryRoutes.js";
import salesRoutes from "./routes/salesRoutes.js";
import supplierRoutes from "./routes/supplierRoutes.js";
import purchaseRoutes from "./routes/purchaseRoutes.js";
import returnRoutes from "./routes/returnRoutes.js";
import customerRoutes from "./routes/customerRoutes.js";
import reportRoutes from "./routes/reportRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import { ALL_ROLES, requireAuth, requireMethodRole, requireRole } from "./middleware/auth.js";

const app = express();
const PORT = process.env.PORT || 5000;

const allowedOrigins = (process.env.CORS_ORIGIN || "http://localhost:5173")
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);

// Security middleware
app.use(helmet());
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true,
  })
);
app.use(express.json({ limit: "2mb" }));

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: "Too many login attempts. Please try again later." },
});
app.use("/api/auth/login", loginLimiter);
app.use("/api/auth", authRoutes);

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

// Protected business routes (operation/method-level least-privilege RBAC)
app.use(
  "/api/products",
  requireAuth,
  requireMethodRole(ALL_ROLES, ["super_admin", "admin", "manager", "inventory_staff"])
);
app.use("/api/products", productRoutes);

app.use(
  "/api/categories",
  requireAuth,
  requireMethodRole(ALL_ROLES, ["super_admin", "admin", "manager", "inventory_staff"])
);
app.use("/api/categories", categoryRoutes);

app.use(
  "/api/inventory",
  requireAuth,
  requireMethodRole(
    ["super_admin", "admin", "manager", "inventory_staff", "accountant"],
    ["super_admin", "admin", "manager", "inventory_staff"]
  )
);
app.use("/api/inventory", inventoryRoutes);

app.use(
  "/api/sales",
  requireAuth,
  requireMethodRole(
    ["super_admin", "admin", "manager", "cashier", "accountant"],
    ["super_admin", "admin", "manager", "cashier"]
  )
);
app.use("/api/sales", salesRoutes);

app.use(
  "/api/returns",
  requireAuth,
  requireMethodRole(
    ["super_admin", "admin", "manager", "cashier", "accountant"],
    ["super_admin", "admin", "manager", "cashier"]
  )
);
app.use("/api/returns", returnRoutes);

app.use(
  "/api/customers",
  requireAuth,
  requireMethodRole(
    ["super_admin", "admin", "manager", "cashier", "accountant"],
    ["super_admin", "admin", "manager", "cashier"]
  )
);
app.use("/api/customers", customerRoutes);

app.use(
  "/api/suppliers",
  requireAuth,
  requireMethodRole(
    ["super_admin", "admin", "manager", "inventory_staff", "accountant"],
    ["super_admin", "admin", "manager", "inventory_staff"]
  )
);
app.use("/api/suppliers", supplierRoutes);

app.use(
  "/api/purchases",
  requireAuth,
  requireMethodRole(
    ["super_admin", "admin", "manager", "inventory_staff", "accountant"],
    ["super_admin", "admin", "manager", "inventory_staff"]
  )
);
app.use("/api/purchases", purchaseRoutes);

app.use(
  "/api/reports",
  requireAuth,
  requireRole("super_admin", "admin", "manager", "accountant"),
  reportRoutes
);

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
