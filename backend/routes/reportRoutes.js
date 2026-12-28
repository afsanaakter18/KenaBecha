import express from "express";
import pool from "../config/db.js";

const router = express.Router();

function roundCurrency(value) {
  return Math.round((Number(value || 0) + Number.EPSILON) * 100) / 100;
}

// GET /api/reports/sales?range=today|week|month|custom&start=YYYY-MM-DD&end=YYYY-MM-DD
router.get("/sales", async (req, res) => {
  try {
    const range = typeof req.query.range === "string" ? req.query.range.trim().toLowerCase() : "today";
    const startParam = typeof req.query.start === "string" ? req.query.start.trim() : "";
    const endParam = typeof req.query.end === "string" ? req.query.end.trim() : "";

    const where = ["s.status != 'cancelled'"];
    const params = [];

    if (range === "today") {
      where.push("DATE(s.sale_date) = CURDATE()");
    } else if (range === "week") {
      where.push("s.sale_date >= DATE_SUB(CURDATE(), INTERVAL 6 DAY)");
    } else if (range === "month") {
      where.push("YEAR(s.sale_date) = YEAR(CURDATE()) AND MONTH(s.sale_date) = MONTH(CURDATE())");
    } else if (range === "custom" && /^\d{4}-\d{2}-\d{2}$/.test(startParam) && /^\d{4}-\d{2}-\d{2}$/.test(endParam)) {
      where.push("DATE(s.sale_date) BETWEEN ? AND ?");
      params.push(startParam, endParam);
    }

    const whereClause = `WHERE ${where.join(" AND ")}`;

    // Subquery aggregates sale_items per sale_id first so joins never duplicate sales.total_amount or sales.tax
    const [rows] = await pool.query(
      `SELECT
         s.id,
         s.invoice_number,
         s.sale_date,
         s.subtotal,
         s.discount,
         s.tax,
         s.total_amount,
         s.amount_paid,
         s.due_amount,
         s.payment_method,
         s.status,
         c.name AS customer_name,
         COALESCE(si_agg.item_count, 0) AS item_count,
         COALESCE(si_agg.cogs, 0) AS cogs
       FROM sales s
       LEFT JOIN customers c ON c.id = s.customer_id
       LEFT JOIN (
         SELECT
           sale_id,
           SUM(quantity) AS item_count,
           SUM(quantity * cost_price) AS cogs
         FROM sale_items
         GROUP BY sale_id
       ) si_agg ON si_agg.sale_id = s.id
       ${whereClause}
       ORDER BY s.sale_date DESC, s.id DESC`,
      params
    );

    // Load return totals separately so missing sale_returns table never breaks reports
    const returnsBySale = new Map();
    if (rows.length > 0) {
      try {
        const saleIds = rows.map((r) => r.id);
        const ph = saleIds.map(() => "?").join(", ");
        const [retRows] = await pool.query(
          `SELECT sale_id, COALESCE(SUM(refund_amount), 0) AS refund_total
           FROM sale_returns
           WHERE sale_id IN (${ph})
           GROUP BY sale_id`,
          saleIds
        );
        for (const r of retRows) returnsBySale.set(r.sale_id, roundCurrency(r.refund_total));
      } catch {
        // sale_returns table not created yet
      }
    }

    const transactions = rows.map((row) => {
      const exVatRevenue = roundCurrency(Math.max(0, Number(row.subtotal || 0) - Number(row.discount || 0)));
      const refundTotal = returnsBySale.get(row.id) || 0;
      const revenue = roundCurrency(Math.max(0, exVatRevenue - refundTotal));
      const cost = roundCurrency(row.cogs);
      const profit = roundCurrency(revenue - cost);
      return {
        id: row.id,
        invoice_number: row.invoice_number,
        customer_name: row.customer_name || "Walk-in Customer",
        sale_date: row.sale_date,
        item_count: Number(row.item_count || 0),
        subtotal: roundCurrency(row.subtotal),
        discount: roundCurrency(row.discount),
        tax: roundCurrency(row.tax),
        refund_total: refundTotal,
        revenue,
        cost,
        profit,
        amount_paid: roundCurrency(row.amount_paid),
        due_amount: roundCurrency(row.due_amount),
        payment_method: row.payment_method,
        status: row.status,
      };
    });

    const summary = transactions.reduce(
      (acc, t) => {
        acc.gross_revenue = roundCurrency(acc.gross_revenue + t.revenue);
        acc.total_cogs = roundCurrency(acc.total_cogs + t.cost);
        acc.total_tax = roundCurrency(acc.total_tax + t.tax);
        acc.total_discount = roundCurrency(acc.total_discount + t.discount);
        acc.total_paid = roundCurrency(acc.total_paid + t.amount_paid);
        acc.total_due = roundCurrency(acc.total_due + t.due_amount);
        return acc;
      },
      {
        invoice_count: transactions.length,
        gross_revenue: 0,
        total_cogs: 0,
        gross_profit: 0,
        total_tax: 0,
        total_discount: 0,
        total_paid: 0,
        total_due: 0,
      }
    );
    summary.gross_profit = roundCurrency(summary.gross_revenue - summary.total_cogs);

    res.json({
      success: true,
      range,
      summary,
      data: transactions,
    });
  } catch (error) {
    console.error("Get sales report failed:", error.message);
    res.status(500).json({ success: false, message: "Failed to generate sales report" });
  }
});

// GET /api/reports/dashboard?days=7|30 - live Dashboard overview metrics
router.get("/dashboard", async (req, res) => {
  try {
    const days = Number(req.query.days) === 30 ? 30 : 7;

    const [[todayRow]] = await pool.query(
      `SELECT
         COALESCE(SUM(total_amount), 0) AS today_sales,
         COUNT(*) AS today_orders
       FROM sales
       WHERE status != 'cancelled' AND DATE(sale_date) = CURDATE()`
    );

    const [[ordersRow]] = await pool.query(
      `SELECT COUNT(*) AS total_orders FROM sales WHERE status != 'cancelled'`
    );

    const [[prodRow]] = await pool.query(
      `SELECT
         COUNT(*) AS total_products,
         COALESCE(SUM(CASE WHEN stock_quantity <= 0 THEN 1 ELSE 0 END), 0) AS out_of_stock_count,
         COALESCE(SUM(CASE WHEN stock_quantity > 0 AND stock_quantity <= min_stock_level THEN 1 ELSE 0 END), 0) AS low_stock_count
       FROM products
       WHERE is_active = 1`
    );

    const [dailyRows] = await pool.query(
      `SELECT
         DATE_FORMAT(sale_date, '%Y-%m-%d') AS day_key,
         COALESCE(SUM(total_amount), 0) AS revenue,
         COUNT(*) AS orders
       FROM sales
       WHERE status != 'cancelled' AND sale_date >= DATE_SUB(CURDATE(), INTERVAL ? DAY)
       GROUP BY DATE_FORMAT(sale_date, '%Y-%m-%d')
       ORDER BY day_key ASC`,
      [days - 1]
    );

    const [topRows] = await pool.query(
      `SELECT
         si.product_id,
         si.product_name,
         SUM(si.quantity) AS total_qty,
         SUM(si.line_total) AS total_revenue
       FROM sale_items si
       INNER JOIN sales s ON s.id = si.sale_id
       WHERE s.status != 'cancelled'
       GROUP BY si.product_id, si.product_name
       ORDER BY total_qty DESC
       LIMIT 5`
    );

    const [recentRows] = await pool.query(
      `SELECT
         s.id,
         s.invoice_number,
         s.sale_date,
         s.total_amount,
         s.payment_method,
         s.status,
         c.name AS customer_name
       FROM sales s
       LEFT JOIN customers c ON c.id = s.customer_id
       ORDER BY s.sale_date DESC, s.id DESC
       LIMIT 5`
    );

    res.json({
      success: true,
      days,
      data: {
        summary: {
          today_sales: roundCurrency(todayRow?.today_sales),
          today_orders: Number(todayRow?.today_orders || 0),
          total_orders: Number(ordersRow?.total_orders || 0),
          total_products: Number(prodRow?.total_products || 0),
          low_stock_count: Number(prodRow?.low_stock_count || 0),
          out_of_stock_count: Number(prodRow?.out_of_stock_count || 0),
        },
        revenue_series: dailyRows.map((r) => ({
          day: r.day_key,
          revenue: roundCurrency(r.revenue),
          orders: Number(r.orders || 0),
        })),
        top_selling: topRows.map((r) => ({
          id: r.product_id,
          name: r.product_name,
          quantity: Number(r.total_qty || 0),
          revenue: roundCurrency(r.total_revenue),
        })),
        recent_sales: recentRows.map((r) => ({
          id: r.id,
          invoice_number: r.invoice_number,
          customer_name: r.customer_name || "Walk-in Customer",
          sale_date: r.sale_date,
          total_amount: roundCurrency(r.total_amount),
          payment_method: r.payment_method,
          status: r.status,
        })),
      },
    });
  } catch (error) {
    console.error("Get dashboard data failed:", error.message);
    res.status(500).json({ success: false, message: "Failed to load dashboard data" });
  }
});

export default router;
