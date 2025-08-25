
import express from 'express';
import cors from 'cors';
import sqlite3 from 'sqlite3';
import { open } from 'sqlite';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

const JWT_SECRET = process.env.JWT_SECRET || 'dev_secret_change_me';

function auth(req, res, next){
  const h = req.headers['authorization'] || '';
  const m = /^Bearer\s+(.+)/i.exec(h);
  if(!m) return res.status(401).json({error:'Missing token'});
  try{
    const payload = jwt.verify(m[1], JWT_SECRET);
    req.user = payload;
    next();
  }catch(e){
    return res.status(401).json({error:'Invalid token'});
  }
}
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

let db;
\1
  // Create users table and alter items to include user_id

  db = await open({ filename: process.env.MONSHOP_DB_PATH || path.join(__dirname, 'monshop.db'),
    driver: sqlite3.Database
  });
  await db.exec(`
    `);
  // try to add user_id to items (ignore if exists)
  try{ await db.exec(`ALTER TABLE items ADD COLUMN user_id INTEGER REFERENCES users(id)`); }catch(e){}
  try{ await db.exec(`ALTER TABLE sales ADD COLUMN user_id INTEGER REFERENCES users(id)`); }catch(e){}
  await db.exec(`
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS users(
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      email TEXT UNIQUE,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS items(
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      code TEXT UNIQUE,
      price REAL NOT NULL DEFAULT 0,
      date_registered TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS stock_in(
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      item_id INTEGER NOT NULL,
      qty INTEGER NOT NULL,
      date TEXT NOT NULL,
      FOREIGN KEY(item_id) REFERENCES items(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS stock_out(
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      item_id INTEGER NOT NULL,
      client_name TEXT,
      unit_price REAL NOT NULL,
      qty INTEGER NOT NULL,
      total REAL NOT NULL,
      date TEXT NOT NULL,
      FOREIGN KEY(item_id) REFERENCES items(id) ON DELETE CASCADE
    );
  `);
}
function today(){ return new Date().toISOString().slice(0,10); }

// Items
app.get('/api/items', async (req,res)=>{
  const items = await db.all('SELECT * FROM items ORDER BY id DESC');
  res.json(items);
});
app.post('/api/items', async (req,res)=>{
  const { name, code, price } = req.body;
  if(!name) return res.status(400).json({error:'name required'});
  const d = today();
  const result = await db.run('INSERT INTO items(name, code, price, date_registered) VALUES (?,?,?,?)', [name, code || null, price || 0, d]);
  const item = await db.get('SELECT * FROM items WHERE id=?', result.lastID);
  res.json(item);
});
app.put('/api/items/:id', async (req,res)=>{
  const { id } = req.params;
  const { name, code, price } = req.body;
  await db.run('UPDATE items SET name=?, code=?, price=? WHERE id=?', [name, code, price, id]);
  const item = await db.get('SELECT * FROM items WHERE id=?', id);
  res.json(item);
});
app.delete('/api/items/:id', async (req,res)=>{
  await db.run('DELETE FROM items WHERE id=?', req.params.id);
  res.json({ok:true});
});

// Stock In
app.get('/api/stock-in', async (req,res)=>{
  const { date } = req.query;
  let rows;
  if(date){
    rows = await db.all(`SELECT si.*, i.name, i.code FROM stock_in si JOIN items i ON i.id=si.item_id WHERE date=? ORDER BY si.id DESC`, [date]);
  }else{
    rows = await db.all(`SELECT si.*, i.name, i.code FROM stock_in si JOIN items i ON i.id=si.item_id ORDER BY si.id DESC`);
  }
  res.json(rows);
});
app.post('/api/stock-in', async (req,res)=>{
  const { item_id, qty, date } = req.body;
  if(!item_id || !qty) return res.status(400).json({error:'item_id and qty required'});
  const d = date || today();
  const r = await db.run('INSERT INTO stock_in(item_id, qty, date) VALUES (?,?,?)', [item_id, qty, d]);
  const row = await db.get('SELECT * FROM stock_in WHERE id=?', r.lastID);
  res.json(row);
});

// Stock Out (Selling)
app.get('/api/stock-out', async (req,res)=>{
  const { date } = req.query;
  let rows;
  if(date){
    rows = await db.all(\`SELECT so.*, i.name, i.code FROM stock_out so JOIN items i ON i.id=so.item_id WHERE date=? ORDER BY so.id DESC\`, [date]);
  }else{
    rows = await db.all(\`SELECT so.*, i.name, i.code FROM stock_out so JOIN items i ON i.id=so.item_id ORDER BY so.id DESC\`);
  }
  res.json(rows);
});
app.post('/api/stock-out', async (req,res)=>{
  const { item_id, client_name, unit_price, qty, date } = req.body;
  if(!item_id || !unit_price || !qty) return res.status(400).json({error:'item_id, unit_price, qty required'});
  const d = date || today();
  const total = Number(unit_price) * Number(qty);
  const r = await db.run('INSERT INTO stock_out(item_id, client_name, unit_price, qty, total, date) VALUES (?,?,?,?,?,?)',
    [item_id, client_name || null, unit_price, qty, total, d]);
  const row = await db.get('SELECT * FROM stock_out WHERE id=?', r.lastID);
  res.json(row);
});

// Reports
app.get('/api/report', async (req,res)=>{
  const { date } = req.query;
  const d = date || today();
  const stockIn = await db.all(\`SELECT si.*, i.name FROM stock_in si JOIN items i ON i.id=si.item_id WHERE si.date=? ORDER BY si.id DESC\`, [d]);
  const stockOut = await db.all(\`SELECT so.*, i.name FROM stock_out so JOIN items i ON i.id=so.item_id WHERE so.date=? ORDER BY so.id DESC\`, [d]);
  const totalBought = (await db.get(\`SELECT COALESCE(SUM(qty),0) as total_qty FROM stock_in WHERE date=?\`, [d])).total_qty;
  const totalSold = (await db.get(\`SELECT COALESCE(SUM(qty),0) as total_qty FROM stock_out WHERE date=?\`, [d])).total_qty;
  const revenue = (await db.get(\`SELECT COALESCE(SUM(total),0) as rev FROM stock_out WHERE date=?\`, [d])).rev;
  res.json({ date: d, stockIn, stockOut, totalBought, totalSold, revenue });
});

// Dashboard
app.get('/api/dashboard', async (req,res)=>{
  const d = today();
  const todayIn = (await db.get(\`SELECT COALESCE(SUM(qty),0) as n FROM stock_in WHERE date=?\`, [d])).n;
  const todayOut = (await db.get(\`SELECT COALESCE(SUM(qty),0) as n FROM stock_out WHERE date=?\`, [d])).n;
  const items = await db.all(\`
    SELECT i.id, i.name, i.code, i.price,
           COALESCE((SELECT SUM(qty) FROM stock_in WHERE item_id=i.id),0) -
           COALESCE((SELECT SUM(qty) FROM stock_out WHERE item_id=i.id),0) AS stock
    FROM items i
    ORDER BY i.name ASC
  \`);
  const totalStock = items.reduce((a,b)=>a + (b.stock||0), 0);
  res.json({ todayIn, todayOut, totalStock, items });
});


// ===== Auth Routes =====
app.post('/api/auth/register', async (req,res)=>{
  try{
    const { username, email, password } = req.body;
    if(!username || !password) return res.status(400).json({error:'username and password required'});
    const hash = bcrypt.hashSync(password, 10);
    const now = new Date().toISOString();
    const { lastID } = await db.run(`INSERT INTO users(username,email,password_hash,created_at) VALUES (?,?,?,?)`, [username, email||null, hash, now]);
    const user = await db.get(`SELECT id, username, email FROM users WHERE id = ?`, [lastID]);
    res.json(user);
  }catch(e){
    if(/UNIQUE/.test(String(e))) return res.status(409).json({error:'username or email already exists'});
    console.error(e);
    res.status(500).json({error:'server error'});
  }
});

app.post('/api/auth/login', async (req,res)=>{
  try{
    const { username, password } = req.body;
    const user = await db.get(`SELECT * FROM users WHERE username = ?`, [username]);
    if(!user) return res.status(401).json({error:'invalid credentials'});
    const ok = bcrypt.compareSync(password, user.password_hash);
    if(!ok) return res.status(401).json({error:'invalid credentials'});
    const token = jwt.sign({ id: user.id, username: user.username }, JWT_SECRET, { expiresIn: '2d' });
    res.json({ token, user: { id:user.id, username:user.username, email:user.email } });
  }catch(e){
    console.error(e);
    res.status(500).json({error:'server error'});
  }
});


app.get('*', (req,res)=> res.sendFile(path.join(__dirname, 'public', 'index.html')));


const PORT = process.env.PORT || 3000;

// Export the Express app for Vercel Serverless Functions
export default app;

// If running locally (not on Vercel), start the HTTP server
if (!process.env.VERCEL) {
  (async ()=>{
    await initDb();
    app.listen(PORT, ()=> console.log('MON SHOP CO. LTD server running at http://localhost:'+PORT));
  })();
} else {
  // On Vercel serverless functions, ensure the DB is initialized on cold start
  await initDb();
}
