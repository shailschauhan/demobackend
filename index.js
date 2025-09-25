// index.js
// Run: npm install express cors morgan mssql

const express = require("express");
const cors = require("cors");
const morgan = require("morgan");
const sql = require("mssql");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(morgan("dev"));

// --- SQL Server connection (Azure SQL)
const config = {
  user: "sqlserver",
  password: "Datasturdy123#",   // replace with your real password
  server: "shailtesting.database.windows.net",
  database: "shailtesting",
  options: {
    encrypt: true,
    trustServerCertificate: false
  },
  port: 1433,
  connectionTimeout: 30000
};

// --- API Routes ---

// GET /items
// GET /items (use stored procedure)
app.get("/items", async (req, res) => {
  try {
    const pool = await sql.connect(config);
    const result = await pool.request().execute("GetItems");
    res.json({ data: result.recordset });
  } catch (err) {
    console.error("SP Error:", err);
    res.status(500).json({ error: "Failed to fetch items" });
  }
});

// POST /items (use stored procedure)
app.post("/items", async (req, res) => {
  const { name, description, status } = req.body;
  try {
    const pool = await sql.connect(config);
    const result = await pool.request()
      .input("name", sql.NVarChar(120), name)
      .input("description", sql.NVarChar(sql.MAX), description || "")
      .input("status", sql.NVarChar(20), status || "active")
      .execute("InsertItem");   // call stored procedure

    const newId = result.recordset[0].NewId;
    res.json({ message: "Created", id: newId });
  } catch (err) {
    console.error("SP Error:", err);
    res.status(500).json({ error: "Insert failed" });
  }
});

// PATCH /items/:id
app.patch("/items/:id", async (req, res) => {
  const { id } = req.params;
  const { name, description, status } = req.body;
  try {
    const pool = await sql.connect(config);
    await pool.request()
      .input("id", sql.Int, id)
      .input("name", sql.NVarChar(120), name)
      .input("description", sql.NVarChar(sql.MAX), description || "")
      .input("status", sql.NVarChar(20), status)
      .query(`
        UPDATE Items
        SET name=@name, description=@description, status=@status, updated_at=GETDATE()
        WHERE id=@id
      `);
    res.json({ message: "Updated" });
  } catch (err) {
    console.error("DB Error:", err);
    res.status(500).json({ error: "Update failed" });
  }
});

// DELETE /items/:id
app.delete("/items/:id", async (req, res) => {
  const { id } = req.params;
  try {
    const pool = await sql.connect(config);
    await pool.request()
      .input("id", sql.Int, id)
      .query("DELETE FROM Items WHERE id=@id");
    res.json({ message: "Deleted" });
  } catch (err) {
    console.error("DB Error:", err);
    res.status(500).json({ error: "Delete failed" });
  }
});

// Health check
app.get("/health", (req, res) => res.json({ ok: true }));

app.listen(PORT, () => console.log(`API running at http://localhost:${PORT}`));