import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const globalForDb = globalThis as unknown as {
  __yukPesanDb?: DatabaseSync;
};

export function hashPin(pin: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(pin, salt, 32).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPin(pin: string, storedHash: string): boolean {
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const derived = crypto.scryptSync(pin, salt, 32);
  const keyBuf = Buffer.from(keyHex, "hex");
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

const DEFAULT_MENU_IMAGES: Record<string, string> = {
  "Es Kopi Susu Gula Aren": "/images/menu/kopi-aren.jpg",
  "Americano Iced": "/images/menu/americano.jpg",
  "Matcha Oat Latte": "/images/menu/matcha-latte.jpg",
  "Es Teh Leci Segar": "/images/menu/teh-leci.jpg",
  "Nasi Goreng Kampung": "/images/menu/nasi-goreng.jpg",
  "Rice Bowl Ayam Sambal Matah": "/images/menu/ayam-matah.jpg",
  "Mie Goreng Tek-Tek": "/images/menu/mie-goreng.jpg",
  "Spaghetti Aglio Olio Tuna": "/images/menu/aglio-olio.jpg",
  "Kentang Goreng Truffle": "/images/menu/kentang-truffle.jpg",
  "Pisang Goreng Keju Cokelat": "/images/menu/pisang-keju.jpg",
  "Croissant Butter Hangat": "/images/menu/croissant.jpg",
  "Roti Bakar Kaya Toast": "/images/menu/kaya-toast.jpg",
};

function initDatabase(): DatabaseSync {
  const dataDir = path.join(process.cwd(), "data");
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }

  const dbPath = path.join(dataDir, "yukpesan.db");
  const db = new DatabaseSync(dbPath);

  db.exec("PRAGMA journal_mode = WAL;");
  db.exec("PRAGMA foreign_keys = ON;");
  db.exec("PRAGMA busy_timeout = 5000;");

  db.exec(`
    CREATE TABLE IF NOT EXISTS settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      store_name TEXT NOT NULL DEFAULT 'Kopi & Dapur Senja',
      store_address TEXT NOT NULL DEFAULT 'Jl. Melati No. 18, Jakarta Selatan • 0812-3456-7890',
      tax_percent REAL NOT NULL DEFAULT 10,
      receipt_footer TEXT NOT NULL DEFAULT 'Terima kasih telah berkunjung ke Kopi & Dapur Senja.',
      session_secret TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      username TEXT NOT NULL UNIQUE,
      pin_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('OWNER', 'CASHIER')),
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS tables (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS menu_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      price INTEGER NOT NULL CHECK (price >= 0),
      image_url TEXT NOT NULL DEFAULT '',
      is_available INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE RESTRICT
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_code TEXT NOT NULL UNIQUE,
      order_type TEXT NOT NULL CHECK (order_type IN ('QR_DINE_IN', 'POS_DINE_IN', 'POS_TAKEAWAY')),
      table_id INTEGER,
      customer_name TEXT NOT NULL DEFAULT 'Pelanggan',
      status TEXT NOT NULL CHECK (status IN ('UNPAID', 'PREPARING', 'COMPLETED', 'CANCELLED', 'VOIDED')),
      subtotal INTEGER NOT NULL DEFAULT 0,
      tax_percent_snapshot REAL NOT NULL DEFAULT 10,
      tax_amount INTEGER NOT NULL DEFAULT 0,
      total_amount INTEGER NOT NULL DEFAULT 0,
      payment_method TEXT CHECK (payment_method IN ('CASH', 'QRIS_NON_CASH')),
      cash_received INTEGER NOT NULL DEFAULT 0,
      change_amount INTEGER NOT NULL DEFAULT 0,
      cashier_id INTEGER,
      void_reason TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      paid_at TEXT,
      completed_at TEXT,
      FOREIGN KEY (table_id) REFERENCES tables(id) ON DELETE SET NULL,
      FOREIGN KEY (cashier_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL,
      menu_item_id INTEGER,
      menu_name_snapshot TEXT NOT NULL,
      unit_price_snapshot INTEGER NOT NULL,
      quantity INTEGER NOT NULL CHECK (quantity > 0),
      notes TEXT NOT NULL DEFAULT '',
      line_total INTEGER NOT NULL,
      FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
      FOREIGN KEY (menu_item_id) REFERENCES menu_items(id) ON DELETE SET NULL
    );

    CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
    CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at);
    CREATE INDEX IF NOT EXISTS idx_orders_paid_at ON orders(paid_at);
    CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON order_items(order_id);
  `);

  seedInitialData(db);

  return db;
}

function seedInitialData(db: DatabaseSync) {
  const existingSettings = db
    .prepare("SELECT id FROM settings WHERE id = 1")
    .get();
  if (!existingSettings) {
    const secret = crypto.randomBytes(32).toString("hex");
    db.prepare(
      `INSERT INTO settings (id, store_name, store_address, tax_percent, receipt_footer, session_secret)
       VALUES (1, ?, ?, ?, ?, ?)`
    ).run(
      "Kopi & Dapur Senja",
      "Jl. Melati No. 18, Jakarta Selatan • 0812-3456-7890",
      10,
      "Terima kasih telah berkunjung! Sampai jumpa kembali di Kopi & Dapur Senja.",
      secret
    );
  }

  const userCountRow = db
    .prepare("SELECT COUNT(*) as count FROM users")
    .get() as { count: number };

  if (userCountRow.count === 0) {
    const insertUser = db.prepare(
      "INSERT INTO users (name, username, pin_hash, role, is_active) VALUES (?, ?, ?, ?, 1)"
    );
    insertUser.run("Raka Pratama", "bos", hashPin("123456"), "OWNER");
    insertUser.run("Siti Rahma", "kasir", hashPin("1234"), "CASHIER");
  }

  const tableCountRow = db
    .prepare("SELECT COUNT(*) as count FROM tables")
    .get() as { count: number };
  if (tableCountRow.count === 0) {
    const insertTable = db.prepare(
      "INSERT INTO tables (name, slug, is_active) VALUES (?, ?, 1)"
    );
    for (let i = 1; i <= 8; i++) {
      const num = String(i).padStart(2, "0");
      insertTable.run(`Meja ${num}`, `meja-${num}`);
    }
  }

  const catCountRow = db
    .prepare("SELECT COUNT(*) as count FROM categories")
    .get() as { count: number };
  if (catCountRow.count === 0) {
    const insertCat = db.prepare(
      "INSERT INTO categories (name, sort_order) VALUES (?, ?)"
    );
    const c1 = Number(insertCat.run("Kopi & Minuman", 1).lastInsertRowid);
    const c2 = Number(insertCat.run("Makanan Utama", 2).lastInsertRowid);
    const c3 = Number(insertCat.run("Cemilan & Roti", 3).lastInsertRowid);

    const insertMenu = db.prepare(
      `INSERT INTO menu_items (category_id, name, description, price, image_url, is_available)
       VALUES (?, ?, ?, ?, ?, 1)`
    );

    // Kopi & Minuman
    insertMenu.run(c1, "Es Kopi Susu Gula Aren", "Double espresso arabika house blend dengan susu segar dan sirup gula aren organik", 24000, DEFAULT_MENU_IMAGES["Es Kopi Susu Gula Aren"]);
    insertMenu.run(c1, "Americano Iced", "Ekstraksi double shot espresso arabika Gayo disajikan dingin menyegarkan", 20000, DEFAULT_MENU_IMAGES["Americano Iced"]);
    insertMenu.run(c1, "Matcha Oat Latte", "Ceremonial matcha Uji Jepang creamy dipadukan susu oat pilihan", 30000, DEFAULT_MENU_IMAGES["Matcha Oat Latte"]);
    insertMenu.run(c1, "Es Teh Leci Segar", "Teh melati seduh harum dengan buah leci utuh dan daun mint segar", 18000, DEFAULT_MENU_IMAGES["Es Teh Leci Segar"]);

    // Makanan Utama
    insertMenu.run(c2, "Nasi Goreng Kampung", "Nasi goreng bumbu rempah tradisional dengan telur mata sapi, acar, dan kerupuk udang", 36000, DEFAULT_MENU_IMAGES["Nasi Goreng Kampung"]);
    insertMenu.run(c2, "Rice Bowl Ayam Sambal Matah", "Fillet ayam krispi hangat di atas nasi pulen dengan sambal matah segar khas Bali", 38000, DEFAULT_MENU_IMAGES["Rice Bowl Ayam Sambal Matah"]);
    insertMenu.run(c2, "Mie Goreng Tek-Tek", "Mie goreng wok smoky dengan suwiran ayam kampung, sawi hijau, dan bawang goreng", 32000, DEFAULT_MENU_IMAGES["Mie Goreng Tek-Tek"]);
    insertMenu.run(c2, "Spaghetti Aglio Olio Tuna", "Pasta al dente ditumis minyak zaitun, bawang putih panggang, cabai, dan tuna segar", 42000, DEFAULT_MENU_IMAGES["Spaghetti Aglio Olio Tuna"]);

    // Cemilan & Roti
    insertMenu.run(c3, "Kentang Goreng Truffle", "Shoestring fries renyah dengan minyak truffle, keju parmesan, dan saus aioli", 26000, DEFAULT_MENU_IMAGES["Kentang Goreng Truffle"]);
    insertMenu.run(c3, "Pisang Goreng Keju Cokelat", "Pisang kepok madu goreng renyah dengan parutan keju cheddar dan meses cokelat", 22000, DEFAULT_MENU_IMAGES["Pisang Goreng Keju Cokelat"]);
    insertMenu.run(c3, "Croissant Butter Hangat", "Pastry berlapis renyah dipanggang segar dengan mentega Prancis premium", 24000, DEFAULT_MENU_IMAGES["Croissant Butter Hangat"]);
    insertMenu.run(c3, "Roti Bakar Kaya Toast", "Roti susu panggang keemasan dengan selai srikaya pandan homemade dan butter dingin", 20000, DEFAULT_MENU_IMAGES["Roti Bakar Kaya Toast"]);
  } else {
    // Ensure default local food photography is linked for any seeded menu item still empty
    const updateImg = db.prepare(
      "UPDATE menu_items SET image_url = ? WHERE name = ? AND (image_url IS NULL OR image_url = '')"
    );
    for (const [name, imgPath] of Object.entries(DEFAULT_MENU_IMAGES)) {
      updateImg.run(imgPath, name);
    }
  }

  // Seed realistic 7-day transaction history so analytics & POS live queues shine immediately
  const orderCountRow = db
    .prepare("SELECT COUNT(*) as count FROM orders")
    .get() as { count: number };
  if (orderCountRow.count === 0) {
    seedRealisticOrders(db);
  }
}

function seedRealisticOrders(db: DatabaseSync) {
  const owner = db
    .prepare("SELECT id FROM users WHERE role = 'OWNER' LIMIT 1")
    .get() as { id: number } | undefined;
  const cashier = db
    .prepare("SELECT id FROM users WHERE role = 'CASHIER' LIMIT 1")
    .get() as { id: number } | undefined;
  const tables = db
    .prepare("SELECT id, slug FROM tables ORDER BY id ASC")
    .all() as { id: number; slug: string }[];
  const menus = db
    .prepare("SELECT id, name, price FROM menu_items ORDER BY id ASC")
    .all() as { id: number; name: string; price: number }[];

  if (!owner || menus.length < 12 || tables.length < 6) return;

  const staffIds = [owner.id, cashier?.id ?? owner.id];
  const byName = new Map(menus.map((m) => [m.name, m]));

  const insertOrder = db.prepare(
    `INSERT INTO orders (
      order_code, order_type, table_id, customer_name, status,
      subtotal, tax_percent_snapshot, tax_amount, total_amount,
      payment_method, cash_received, change_amount, cashier_id,
      created_at, paid_at, completed_at
    ) VALUES (?, ?, ?, ?, ?, ?, 10, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );

  const insertItem = db.prepare(
    `INSERT INTO order_items (
      order_id, menu_item_id, menu_name_snapshot, unit_price_snapshot,
      quantity, notes, line_total
    ) VALUES (?, ?, ?, ?, ?, ?, ?)`
  );

  type SeedSpec = {
    daysAgo: number;
    hour: number;
    minute: number;
    type: "QR_DINE_IN" | "POS_DINE_IN" | "POS_TAKEAWAY";
    tableIdx: number | null;
    customer: string;
    status: "UNPAID" | "PREPARING" | "COMPLETED";
    method: "CASH" | "QRIS_NON_CASH" | null;
    staffIdx: number;
    items: [string, number, string][];
  };

  const now = new Date();
  const curHour = now.getHours();

  // Keep today's completed timestamps cleanly in the past relative to local clock
  const safeTodayTime = (minsAgo: number) => {
    const d = new Date(now.getTime() - minsAgo * 60 * 1000);
    return d;
  };

  const makePastDate = (daysAgo: number, hour: number, minute: number) => {
    const d = new Date();
    d.setDate(d.getDate() - daysAgo);
    d.setHours(hour, minute, 0, 0);
    return d;
  };

  const historicalSpecs: SeedSpec[] = [
    // 6 days ago
    { daysAgo: 6, hour: 9, minute: 15, type: "QR_DINE_IN", tableIdx: 0, customer: "Andi", status: "COMPLETED", method: "QRIS_NON_CASH", staffIdx: 0, items: [["Es Kopi Susu Gula Aren", 2, "Less ice"], ["Croissant Butter Hangat", 2, ""]] },
    { daysAgo: 6, hour: 12, minute: 30, type: "QR_DINE_IN", tableIdx: 2, customer: "Nadia", status: "COMPLETED", method: "CASH", staffIdx: 1, items: [["Nasi Goreng Kampung", 1, "Pedas"], ["Rice Bowl Ayam Sambal Matah", 1, ""], ["Es Teh Leci Segar", 2, ""]] },
    { daysAgo: 6, hour: 16, minute: 10, type: "POS_TAKEAWAY", tableIdx: null, customer: "Bagas", status: "COMPLETED", method: "QRIS_NON_CASH", staffIdx: 1, items: [["Matcha Oat Latte", 2, "Less sugar"], ["Kentang Goreng Truffle", 1, ""]] },

    // 5 days ago
    { daysAgo: 5, hour: 10, minute: 5, type: "QR_DINE_IN", tableIdx: 1, customer: "Clara", status: "COMPLETED", method: "QRIS_NON_CASH", staffIdx: 0, items: [["Americano Iced", 2, ""], ["Roti Bakar Kaya Toast", 1, ""]] },
    { daysAgo: 5, hour: 13, minute: 20, type: "QR_DINE_IN", tableIdx: 3, customer: "Fajar & Tim", status: "COMPLETED", method: "QRIS_NON_CASH", staffIdx: 1, items: [["Spaghetti Aglio Olio Tuna", 2, ""], ["Rice Bowl Ayam Sambal Matah", 2, "Sambal pisah"], ["Es Kopi Susu Gula Aren", 3, ""]] },
    { daysAgo: 5, hour: 17, minute: 45, type: "POS_DINE_IN", tableIdx: 4, customer: "Hendra", status: "COMPLETED", method: "CASH", staffIdx: 0, items: [["Mie Goreng Tek-Tek", 1, ""], ["Es Teh Leci Segar", 1, ""], ["Pisang Goreng Keju Cokelat", 1, ""]] },

    // 4 days ago
    { daysAgo: 4, hour: 9, minute: 40, type: "POS_TAKEAWAY", tableIdx: null, customer: "Siska", status: "COMPLETED", method: "QRIS_NON_CASH", staffIdx: 0, items: [["Es Kopi Susu Gula Aren", 3, ""], ["Croissant Butter Hangat", 2, "Hangatkan"]] },
    { daysAgo: 4, hour: 12, minute: 50, type: "QR_DINE_IN", tableIdx: 0, customer: "Reza", status: "COMPLETED", method: "CASH", staffIdx: 1, items: [["Nasi Goreng Kampung", 2, ""], ["Americano Iced", 2, ""]] },
    { daysAgo: 4, hour: 15, minute: 30, type: "QR_DINE_IN", tableIdx: 5, customer: "Dina", status: "COMPLETED", method: "QRIS_NON_CASH", staffIdx: 1, items: [["Matcha Oat Latte", 2, ""], ["Kentang Goreng Truffle", 1, ""], ["Pisang Goreng Keju Cokelat", 1, ""]] },

    // 3 days ago
    { daysAgo: 3, hour: 10, minute: 25, type: "QR_DINE_IN", tableIdx: 2, customer: "Kevin", status: "COMPLETED", method: "QRIS_NON_CASH", staffIdx: 0, items: [["Es Kopi Susu Gula Aren", 2, ""], ["Roti Bakar Kaya Toast", 2, ""]] },
    { daysAgo: 3, hour: 13, minute: 10, type: "QR_DINE_IN", tableIdx: 1, customer: "Putri", status: "COMPLETED", method: "CASH", staffIdx: 1, items: [["Rice Bowl Ayam Sambal Matah", 2, ""], ["Spaghetti Aglio Olio Tuna", 1, ""], ["Es Teh Leci Segar", 3, "Less ice"]] },
    { daysAgo: 3, hour: 16, minute: 40, type: "POS_TAKEAWAY", tableIdx: null, customer: "Yusuf", status: "COMPLETED", method: "CASH", staffIdx: 1, items: [["Americano Iced", 2, ""], ["Croissant Butter Hangat", 1, ""]] },
    { daysAgo: 3, hour: 19, minute: 5, type: "QR_DINE_IN", tableIdx: 4, customer: "Rani", status: "COMPLETED", method: "QRIS_NON_CASH", staffIdx: 0, items: [["Mie Goreng Tek-Tek", 2, "Pedas sedang"], ["Kentang Goreng Truffle", 1, ""], ["Matcha Oat Latte", 2, ""]] },

    // 2 days ago
    { daysAgo: 2, hour: 9, minute: 30, type: "QR_DINE_IN", tableIdx: 0, customer: "Dewi", status: "COMPLETED", method: "QRIS_NON_CASH", staffIdx: 0, items: [["Es Kopi Susu Gula Aren", 2, ""], ["Croissant Butter Hangat", 2, ""]] },
    { daysAgo: 2, hour: 12, minute: 15, type: "QR_DINE_IN", tableIdx: 3, customer: "Bima", status: "COMPLETED", method: "QRIS_NON_CASH", staffIdx: 1, items: [["Nasi Goreng Kampung", 2, ""], ["Rice Bowl Ayam Sambal Matah", 1, ""], ["Es Kopi Susu Gula Aren", 3, "Less sugar"]] },
    { daysAgo: 2, hour: 15, minute: 50, type: "POS_DINE_IN", tableIdx: 2, customer: "Tania", status: "COMPLETED", method: "CASH", staffIdx: 1, items: [["Matcha Oat Latte", 1, ""], ["Pisang Goreng Keju Cokelat", 2, ""]] },
    { daysAgo: 2, hour: 18, minute: 20, type: "QR_DINE_IN", tableIdx: 5, customer: "Arif", status: "COMPLETED", method: "QRIS_NON_CASH", staffIdx: 0, items: [["Spaghetti Aglio Olio Tuna", 2, "Extra pedas"], ["Es Teh Leci Segar", 2, ""], ["Kentang Goreng Truffle", 1, ""]] },

    // Yesterday
    { daysAgo: 1, hour: 9, minute: 20, type: "POS_TAKEAWAY", tableIdx: null, customer: "Maya", status: "COMPLETED", method: "QRIS_NON_CASH", staffIdx: 0, items: [["Es Kopi Susu Gula Aren", 2, ""], ["Americano Iced", 1, ""], ["Roti Bakar Kaya Toast", 1, ""]] },
    { daysAgo: 1, hour: 12, minute: 40, type: "QR_DINE_IN", tableIdx: 1, customer: "Galih & Rekan", status: "COMPLETED", method: "QRIS_NON_CASH", staffIdx: 1, items: [["Rice Bowl Ayam Sambal Matah", 3, ""], ["Nasi Goreng Kampung", 1, ""], ["Es Kopi Susu Gula Aren", 2, ""], ["Es Teh Leci Segar", 2, ""]] },
    { daysAgo: 1, hour: 15, minute: 15, type: "QR_DINE_IN", tableIdx: 4, customer: "Laras", status: "COMPLETED", method: "CASH", staffIdx: 1, items: [["Matcha Oat Latte", 2, "Oat milk"], ["Kentang Goreng Truffle", 1, ""], ["Croissant Butter Hangat", 1, ""]] },
    { daysAgo: 1, hour: 18, minute: 45, type: "QR_DINE_IN", tableIdx: 0, customer: "Yoga", status: "COMPLETED", method: "CASH", staffIdx: 0, items: [["Mie Goreng Tek-Tek", 2, ""], ["Spaghetti Aglio Olio Tuna", 1, ""], ["Es Teh Leci Segar", 2, ""]] },
  ];

  // Today's live operational orders (guaranteed inside today's calendar day)
  const minsSinceMidnight = curHour * 60 + now.getMinutes();
  const clampMinsAgo = (preferred: number) =>
    Math.min(preferred, Math.max(2, minsSinceMidnight - 1));

  const todaySpecs: {
    minsAgo: number;
    type: "QR_DINE_IN" | "POS_DINE_IN" | "POS_TAKEAWAY";
    tableIdx: number | null;
    customer: string;
    status: "UNPAID" | "PREPARING" | "COMPLETED";
    method: "CASH" | "QRIS_NON_CASH" | null;
    staffIdx: number;
    items: [string, number, string][];
  }[] = [
    { minsAgo: clampMinsAgo(140), type: "QR_DINE_IN", tableIdx: 0, customer: "Rina Kartika", status: "COMPLETED", method: "CASH", staffIdx: 0, items: [["Es Kopi Susu Gula Aren", 2, "Less ice"], ["Nasi Goreng Kampung", 1, "Pedas sedang"]] },
    { minsAgo: clampMinsAgo(95), type: "POS_TAKEAWAY", tableIdx: null, customer: "Dimas Saputra", status: "COMPLETED", method: "QRIS_NON_CASH", staffIdx: 1, items: [["Americano Iced", 2, ""], ["Croissant Butter Hangat", 2, "Hangatkan"]] },
    { minsAgo: clampMinsAgo(55), type: "QR_DINE_IN", tableIdx: 3, customer: "Alya & Bintang", status: "COMPLETED", method: "QRIS_NON_CASH", staffIdx: 0, items: [["Rice Bowl Ayam Sambal Matah", 2, ""], ["Matcha Oat Latte", 2, "Less sugar"], ["Kentang Goreng Truffle", 1, "Saus pisah"]] },
    { minsAgo: clampMinsAgo(28), type: "POS_DINE_IN", tableIdx: 4, customer: "Pak Hendro", status: "COMPLETED", method: "CASH", staffIdx: 1, items: [["Spaghetti Aglio Olio Tuna", 1, ""], ["Es Teh Leci Segar", 1, ""], ["Pisang Goreng Keju Cokelat", 1, ""]] },
    { minsAgo: clampMinsAgo(8), type: "QR_DINE_IN", tableIdx: 1, customer: "Nabila", status: "PREPARING", method: "QRIS_NON_CASH", staffIdx: 1, items: [["Matcha Oat Latte", 1, "Less ice"], ["Roti Bakar Kaya Toast", 1, "Potong 4"]] },
    { minsAgo: clampMinsAgo(3), type: "QR_DINE_IN", tableIdx: 2, customer: "Rafi Ramadhan", status: "UNPAID", method: null, staffIdx: 0, items: [["Es Kopi Susu Gula Aren", 1, "Less sugar"], ["Rice Bowl Ayam Sambal Matah", 1, "Sambal pisah"]] },
  ];

  let seq = 1;

  const insertEntry = (
    createdDate: Date,
    spec: {
      type: "QR_DINE_IN" | "POS_DINE_IN" | "POS_TAKEAWAY";
      tableIdx: number | null;
      customer: string;
      status: "UNPAID" | "PREPARING" | "COMPLETED";
      method: "CASH" | "QRIS_NON_CASH" | null;
      staffIdx: number;
      items: [string, number, string][];
    }
  ) => {
    const code = `YP-${String(seq++).padStart(3, "0")}`;
    let subtotal = 0;
    const resolved: { id: number; name: string; price: number; qty: number; notes: string; line: number }[] = [];

    for (const [mName, qty, notes] of spec.items) {
      const m = byName.get(mName);
      if (!m) continue;
      const line = m.price * qty;
      subtotal += line;
      resolved.push({ id: m.id, name: m.name, price: m.price, qty, notes, line });
    }
    if (resolved.length === 0) return;

    const tax = Math.round(subtotal * 0.1);
    const total = subtotal + tax;
    const isPaid = spec.status === "PREPARING" || spec.status === "COMPLETED";
    const cashReceived =
      isPaid && spec.method === "CASH"
        ? Math.ceil(total / 50000) * 50000
        : isPaid
        ? total
        : 0;
    const changeAmt = isPaid && spec.method === "CASH" ? cashReceived - total : 0;

    const createdIso = createdDate.toISOString();
    const paidIso = isPaid
      ? new Date(createdDate.getTime() + 2 * 60 * 1000).toISOString()
      : null;
    const completedIso =
      spec.status === "COMPLETED"
        ? new Date(createdDate.getTime() + 12 * 60 * 1000).toISOString()
        : null;

    const tableId =
      spec.tableIdx !== null && tables[spec.tableIdx] ? tables[spec.tableIdx].id : null;

    const res = insertOrder.run(
      code,
      spec.type,
      tableId,
      spec.customer,
      spec.status,
      subtotal,
      tax,
      total,
      isPaid ? spec.method : null,
      cashReceived,
      changeAmt,
      isPaid ? staffIds[spec.staffIdx] : null,
      createdIso,
      paidIso,
      completedIso
    );

    const orderId = Number(res.lastInsertRowid);
    for (const it of resolved) {
      insertItem.run(orderId, it.id, it.name, it.price, it.qty, it.notes, it.line);
    }
  };

  for (const h of historicalSpecs) {
    insertEntry(makePastDate(h.daysAgo, h.hour, h.minute), h);
  }
  for (const t of todaySpecs) {
    insertEntry(safeTodayTime(t.minsAgo), t);
  }
}

export function getDb(): DatabaseSync {
  if (!globalForDb.__yukPesanDb) {
    globalForDb.__yukPesanDb = initDatabase();
  }
  return globalForDb.__yukPesanDb;
}

function toPlain<T>(row: unknown): T {
  return Object.assign({}, row) as T;
}

export function queryAll<T>(sql: string, ...params: SQLInputValue[]): T[] {
  const db = getDb();
  const rows = db.prepare(sql).all(...params);
  return rows.map((r) => toPlain<T>(r));
}

export function queryOne<T>(sql: string, ...params: SQLInputValue[]): T | undefined {
  const db = getDb();
  const row = db.prepare(sql).get(...params);
  return row ? toPlain<T>(row) : undefined;
}

export function runStmt(sql: string, ...params: SQLInputValue[]) {
  const db = getDb();
  const res = db.prepare(sql).run(...params);
  return {
    changes: Number(res.changes),
    lastInsertRowid: Number(res.lastInsertRowid),
  };
}

export function withTransaction<T>(fn: () => T): T {
  const db = getDb();
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = fn();
    db.exec("COMMIT");
    return result;
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}

export function generateNextOrderCode(): string {
  const row = queryOne<{ max_id: number | null }>(
    "SELECT MAX(id) as max_id FROM orders"
  );
  const nextNum = (row?.max_id ?? 0) + 1;
  return `YP-${String(nextNum).padStart(3, "0")}`;
}
