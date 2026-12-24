const crypto = require("node:crypto");
const { isIP } = require("node:net");
const path = require("node:path");
const express = require("express");
const { rateLimit, ipKeyGenerator } = require("express-rate-limit");
const { Pool } = require("pg");

const port = Number(process.env.PORT) || 3000;
const adminUsername = process.env.ADMIN_USERNAME;
const adminPassword = process.env.ADMIN_PASSWORD;
const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error("DATABASE_URL must be set.");
}

if (!adminUsername || !adminPassword || adminPassword.length < 16) {
  throw new Error("Set ADMIN_USERNAME and an ADMIN_PASSWORD of at least 16 characters.");
}

const pool = new Pool({ connectionString: databaseUrl });
const app = express();

pool.on("error", (error) => {
  console.error("Unexpected PostgreSQL pool error:", error);
});

app.disable("x-powered-by");
app.use(express.json({ limit: "16kb" }));
app.use(express.static(path.join(__dirname, "public")));

function getClientIp(req) {
  if (process.env.RENDER === "true") {
    const ip = req.get("CF-Connecting-IP")?.trim();
    if (ip && isIP(ip)) return ip;
  }
  return req.socket.remoteAddress;
}

const submissionLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  keyGenerator: (req) => ipKeyGenerator(getClientIp(req)),
  message: { error: "Забагато спроб. Будь ласка, спробуйте пізніше." }
});

function matchesSecret(actual, expected) {
  const actualBuffer = Buffer.from(actual);
  const expectedBuffer = Buffer.from(expected);

  return actualBuffer.length === expectedBuffer.length
    && crypto.timingSafeEqual(actualBuffer, expectedBuffer);
}

function requireAdmin(req, res, next) {
  const authorization = req.get("authorization") || "";
  const [scheme, encodedCredentials] = authorization.split(" ");

  if (scheme !== "Basic" || !encodedCredentials) {
    res.set("WWW-Authenticate", 'Basic realm="Message inbox", charset="UTF-8"');
    return res.status(401).send("Потрібна авторизація.");
  }

  const credentials = Buffer.from(encodedCredentials, "base64").toString("utf8");
  const separator = credentials.indexOf(":");
  if (separator < 0) {
    res.set("WWW-Authenticate", 'Basic realm="Message inbox", charset="UTF-8"');
    return res.status(401).send("Неправильні облікові дані.");
  }

  const username = credentials.slice(0, separator);
  const password = credentials.slice(separator + 1);
  const isValid = matchesSecret(username, adminUsername)
    && matchesSecret(password, adminPassword);

  if (!isValid) {
    res.set("WWW-Authenticate", 'Basic realm="Message inbox", charset="UTF-8"');
    return res.status(401).send("Неправильні облікові дані.");
  }

  next();
}

app.get("/admin", requireAdmin, (req, res) => {
  res.set("Cache-Control", "no-store");
  res.sendFile(path.join(__dirname, "private", "admin.html"));
});

app.get("/api/messages", requireAdmin, async (req, res, next) => {
  try {
    const result = await pool.query(
      "SELECT id, name, message, ip_address, user_agent, created_at FROM messages ORDER BY created_at DESC LIMIT 200"
    );
    res.set("Cache-Control", "no-store");
    res.json(result.rows);
  } catch (error) {
    next(error);
  }
});

app.post("/api/messages", submissionLimit, async (req, res, next) => {
  const name = typeof req.body.name === "string" ? req.body.name.trim() : "";
  const message = typeof req.body.message === "string" ? req.body.message.trim() : "";

  if (!name || name.length > 100 || !message || message.length > 4000) {
    return res.status(400).json({
      error: "Неправильний логін"
    });
  }

  try {
    await pool.query(
      "INSERT INTO messages (name, message, ip_address, user_agent) VALUES ($1, $2, $3, $4)",
      [name, message, getClientIp(req), req.get("user-agent") || null]
    );
    res.status(201).json({ ok: true });
  } catch (error) {
    next(error);
  }
});

app.use((error, req, res, next) => {
  if (res.headersSent) {
    return next(error);
  }

  console.error("Request failed:", error);
  res.status(500).json({ error: "Не вдалося виконати запит. Спробуйте пізніше." });
});

async function start() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS messages (
      id BIGSERIAL PRIMARY KEY,
      name VARCHAR(100) NOT NULL,
      message VARCHAR(4000) NOT NULL,
      ip_address INET,
      user_agent TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await pool.query("ALTER TABLE messages ADD COLUMN IF NOT EXISTS ip_address INET");
  await pool.query("ALTER TABLE messages ADD COLUMN IF NOT EXISTS user_agent TEXT");

  app.listen(port, () => {
    console.log(`Message box listening on port ${port}`);
  });
}

start().catch((error) => {
  console.error("Could not start the application:", error);
  process.exitCode = 1;
});
