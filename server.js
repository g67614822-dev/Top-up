import express from "express";
import cors from "cors";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static("public"));

const DB_PATH = path.join(__dirname, "db.json");

// Init DB si pas existe
if (!fs.existsSync(DB_PATH)) {
  const initData = {
    users: [],
    history: [],
    services: [
      { id: 1, cat: "fb", name: "Facebook Likes", rate: 1.5, status: "online" },
      { id: 2, cat: "fb", name: "Facebook Followers", rate: 5, status: "online" },
      { id: 3, cat: "tt", name: "TikTok Followers", rate: 15, status: "online" },
      { id: 4, cat: "tt", name: "TikTok Likes", rate: 8, status: "online" }
    ],
    settings: {
      admin_code: "20202404",
      admin_name: "MOUNA ESSA ALIDA",
      admin_mvola: "034 54 004 08",
      admin_orange: "037 28 696 44"
    }
  };
  fs.writeFileSync(DB_PATH, JSON.stringify(initData, null, 2));
}

const readDB = () => JSON.parse(fs.readFileSync(DB_PATH));
const writeDB = (data) => fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2));

// Routes User
app.post("/api/login", (req, res) => {
  const { name, phone } = req.body;
  const db = readDB();
  let user = db.users.find(u => u.phone === phone);
  
  if (!user) {
    user = { id: Date.now(), name, phone, solde: 0 };
    db.users.push(user);
    writeDB(db);
  }
  res.json(user);
});

app.get("/api/services", (req, res) => {
  const db = readDB();
  const grouped = { fb: [], tt: [] };
  db.services.forEach(s => grouped[s.cat].push(s));
  res.json(grouped);
});

app.post("/api/order", (req, res) => {
  const { phone, service, url, qty, amount } = req.body;
  const db = readDB();
  const user = db.users.find(u => u.phone === phone);
  if (!user) return res.status(404).json({ error: "User not found" });
  if (user.solde < amount) return res.status(400).json({ error: "Solde insuffisant" });

  user.solde -= amount;
  db.history.push({
    id: Date.now(),
    user_id: user.id,
    type: "Boost",
    service, url, qty,
    amount: -amount,
    status: "Waiting",
    created_at: new Date().toISOString()
  });
  writeDB(db);
  res.json({ success: true });
});

app.post("/api/recharge", (req, res) => {
  const { phone, ref, amount } = req.body;
  const db = readDB();
  const user = db.users.find(u => u.phone === phone);
  if (!user) return res.status(404).json({ error: "User not found" });

  db.history.push({
    id: Date.now(),
    user_id: user.id,
    type: "Recharge",
    ref, amount,
    status: "Waiting",
    created_at: new Date().toISOString()
  });
  writeDB(db);
  res.json({ success: true });
});

app.get("/api/history/:phone", (req, res) => {
  const db = readDB();
  const user = db.users.find(u => u.phone === req.params.phone);
  if (!user) return res.json([]);
  const history = db.history.filter(h => h.user_id === user.id).reverse();
  res.json(history);
});

app.get("/api/settings", (req, res) => {
  const db = readDB();
  res.json(db.settings);
});

// Routes Admin
app.post("/api/admin/login", (req, res) => {
  const { code } = req.body;
  const db = readDB();
  res.json({ ok: code === db.settings.admin_code });
});

app.get("/api/admin/orders", (req, res) => {
  const db = readDB();
  const orders = db.history
    .filter(h => h.status === "Waiting")
    .map(h => {
      const user = db.users.find(u => u.id === h.user_id);
      return { ...h, name: user?.name, phone: user?.phone };
    })
    .reverse();
  res.json(orders);
});

app.get("/api/admin/all", (req, res) => {
  const db = readDB();
  const all = db.history
    .map(h => {
      const user = db.users.find(u => u.id === h.user_id);
      return { ...h, name: user?.name, phone: user?.phone };
    })
    .reverse();
  res.json(all);
});

app.post("/api/admin/approve", (req, res) => {
  const { id } = req.body;
  const db = readDB();
  const order = db.history.find(h => h.id === id);
  if (!order) return res.status(404).json({ error: "Not found" });

  if (order.type === "Recharge") {
    const user = db.users.find(u => u.id === order.user_id);
    user.solde += order.amount;
  }
  order.status = "Success";
  writeDB(db);
  res.json({ success: true });
});

app.post("/api/admin/toggle-service", (req, res) => {
  const { id, status } = req.body;
  const db = readDB();
  const service = db.services.find(s => s.id === id);
  if (service) service.status = status;
  writeDB(db);
  res.json({ success: true });
});

app.post("/api/admin/update-settings", (req, res) => {
  const { admin_name, admin_mvola, admin_orange } = req.body;
  const db = readDB();
  db.settings.admin_name = admin_name;
  db.settings.admin_mvola = admin_mvola;
  db.settings.admin_orange = admin_orange;
  writeDB(db);
  res.json({ success: true });
});

app.post("/api/admin/change-password", (req, res) => {
  const { old_code, new_code } = req.body;
  const db = readDB();
  if (old_code !== db.settings.admin_code) return res.status(400).json({ error: "Code actuel incorrect" });
  db.settings.admin_code = new_code;
  writeDB(db);
  res.json({ success: true });
});

app.get("/api/admin/stats", (req, res) => {
  const db = readDB();
  const money = db.history.filter(h => h.status === "Success" && h.amount < 0).reduce((a, b) => a + Math.abs(b.amount), 0);
  const pending = db.history.filter(h => h.status === "Waiting").length;
  const users = db.users.length;
  res.json({ money, pending, users });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log("Server running on port " + PORT));
