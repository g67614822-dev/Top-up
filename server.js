const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
const DB_PATH = path.join(__dirname, 'db.json');

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Init DB si elle existe pas
if (!fs.existsSync(DB_PATH)) {
  fs.writeFileSync(DB_PATH, JSON.stringify({ users: [], transactions: [] }, null, 2));
}

function readDB() {
  return JSON.parse(fs.readFileSync(DB_PATH));
}

function writeDB(data) {
  fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2));
}

// Route test
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Inscription
app.post('/api/register', (req, res) => {
  const { name, phone } = req.body;
  if (!name || !phone) {
    return res.status(400).json({ error: 'Nom et téléphone requis' });
  }
  
  const db = readDB();
  if (db.users.find(u => u.phone === phone)) {
    return res.status(400).json({ error: 'Ce numéro existe déjà' });
  }
  
  const user = { 
    id: Date.now(), 
    name, 
    phone, 
    balance: 0, 
    createdAt: new Date().toISOString() 
  };
  
  db.users.push(user);
  writeDB(db);
  res.json({ success: true, user });
});

// Connexion
app.post('/api/login', (req, res) => {
  const { phone } = req.body;
  const db = readDB();
  const user = db.users.find(u => u.phone === phone);
  
  if (!user) {
    return res.status(404).json({ error: 'Utilisateur introuvable' });
  }
  
  res.json({ success: true, user });
});

// Recharge HIDITRA
app.post('/api/topup', (req, res) => {
  const { phone, amount } = req.body;
  const amountNum = parseInt(amount);
  
  if (!phone || !amountNum || amountNum <= 0) {
    return res.status(400).json({ error: 'Données invalides' });
  }
  
  const db = readDB();
  const user = db.users.find(u => u.phone === phone);
  
  if (!user) {
    return res.status(404).json({ error: 'Utilisateur introuvable' });
  }
  
  user.balance += amountNum;
  
  db.transactions.push({ 
    id: Date.now(), 
    phone, 
    amount: amountNum, 
    type: 'topup', 
    status: 'success', 
    date: new Date().toISOString() 
  });
  
  writeDB(db);
  res.json({ success: true, balance: user.balance });
});

// Récupérer solde
app.get('/api/balance/:phone', (req, res) => {
  const db = readDB();
  const user = db.users.find(u => u.phone === req.params.phone);
  
  if (!user) {
    return res.status(404).json({ error: 'Utilisateur introuvable' });
  }
  
  res.json({ balance: user.balance });
});

// Connexion admin
app.post('/api/admin/login', (req, res) => {
  const { code } = req.body;
  if (code === '20202404') {
    res.json({ success: true });
  } else {
    res.status(401).json({ error: 'Code incorrect' });
  }
});

// Récupérer tous les users - admin only
app.get('/api/admin/users', (req, res) => {
  const db = readDB();
  res.json(db.users);
});

// Récupérer toutes les transactions - admin only
app.get('/api/admin/transactions', (req, res) => {
  const db = readDB();
  res.json(db.transactions);
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
