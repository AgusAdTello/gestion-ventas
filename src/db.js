import Database from "@tauri-apps/plugin-sql";
import { DEFAULT_APPEARANCE } from "./lib/appearance";

let dbInstance = null;

const HASH_PREFIX = "sha256:";
const HASH_SALT = "adrev-pos-offline-v2:";

export async function hashPassword(plain) {
  const input = `${HASH_SALT}${String(plain ?? "")}`;
  if (typeof crypto !== "undefined" && crypto.subtle) {
    const data = new TextEncoder().encode(input);
    const buf = await crypto.subtle.digest("SHA-256", data);
    const hex = Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
    return `${HASH_PREFIX}${hex}`;
  }
  // Fallback determinista para entornos sin subtle (nunca texto plano)
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `${HASH_PREFIX}fb${(h >>> 0).toString(16).padStart(8, "0")}`;
}

export async function verifyPassword(plain, stored) {
  const storedStr = String(stored ?? "");
  if (storedStr.startsWith(HASH_PREFIX)) {
    const candidate = await hashPassword(plain);
    return { ok: candidate === storedStr, needsUpgrade: false };
  }
  // Compatibilidad transparente con contraseñas legadas en texto plano
  return { ok: String(plain ?? "") === storedStr, needsUpgrade: true };
}

async function safeAlter(db, sql) {
  try {
    await db.execute(sql);
  } catch {
    // La columna ya existe — migración idempotente no destructiva
  }
}

export async function initDB() {
  const db = await Database.load("sqlite:mis_sabores.db");

  // 1. USUARIOS
  await db.execute(`
    CREATE TABLE IF NOT EXISTS usuarios (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      rol TEXT NOT NULL
    )
  `);
  await safeAlter(db, "ALTER TABLE usuarios ADD COLUMN nombre_completo TEXT DEFAULT ''");
  await safeAlter(db, "ALTER TABLE usuarios ADD COLUMN tope_descuento REAL DEFAULT 10");
  await safeAlter(db, "ALTER TABLE usuarios ADD COLUMN activo INTEGER DEFAULT 1");

  const creador = await db.select("SELECT id FROM usuarios WHERE username = $1", ["admin"]);
  if (creador.length === 0) {
    const hashed = await hashPassword("admin1967");
    await db.execute(
      "INSERT INTO usuarios (username, password, rol, nombre_completo, tope_descuento, activo) VALUES ($1, $2, $3, $4, $5, $6)",
      ["admin", hashed, "CREADOR", "Administrador Principal", 100, 1]
    );
  }

  // 2. CATEGORÍAS / SECTORES / RUBROS
  await db.execute(`
    CREATE TABLE IF NOT EXISTS categorias (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nombre TEXT UNIQUE NOT NULL,
      activo INTEGER DEFAULT 1
    )
  `);

  // 3. PROVEEDORES / CORREDORES (con WhatsApp para pedidos directos)
  await db.execute(`
    CREATE TABLE IF NOT EXISTS proveedores (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nombre TEXT NOT NULL,
      contacto TEXT DEFAULT '',
      whatsapp TEXT DEFAULT '',
      email TEXT DEFAULT '',
      cuit TEXT DEFAULT '',
      notas TEXT DEFAULT '',
      activo INTEGER DEFAULT 1,
      creado_en TEXT DEFAULT ''
    )
  `);

  // 4. PRODUCTOS (preserva todas las columnas previas y agrega las compatibles con adrev.on)
  await db.execute(`
    CREATE TABLE IF NOT EXISTS productos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nombre TEXT NOT NULL,
      precio REAL NOT NULL,
      stock REAL NOT NULL
    )
  `);
  await safeAlter(db, "ALTER TABLE productos ADD COLUMN activo INTEGER DEFAULT 1");
  await safeAlter(db, "ALTER TABLE productos ADD COLUMN sku TEXT DEFAULT ''");
  await safeAlter(db, "ALTER TABLE productos ADD COLUMN codigo_barras TEXT DEFAULT ''");
  await safeAlter(db, "ALTER TABLE productos ADD COLUMN categoria_id INTEGER");
  await safeAlter(db, "ALTER TABLE productos ADD COLUMN proveedor_id INTEGER");
  await safeAlter(db, "ALTER TABLE productos ADD COLUMN costo REAL DEFAULT 0");
  await safeAlter(db, "ALTER TABLE productos ADD COLUMN stock_minimo REAL DEFAULT 4");
  await safeAlter(db, "ALTER TABLE productos ADD COLUMN unidad TEXT DEFAULT 'unit'");
  await safeAlter(db, "ALTER TABLE productos ADD COLUMN pesable INTEGER DEFAULT 0");
  await safeAlter(db, "ALTER TABLE productos ADD COLUMN vencimiento TEXT DEFAULT ''");

  // 5. CLIENTES (Cuenta corriente / fiado)
  await db.execute(`
    CREATE TABLE IF NOT EXISTS clientes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nombre TEXT NOT NULL,
      telefono TEXT DEFAULT '',
      email TEXT DEFAULT '',
      documento TEXT DEFAULT '',
      limite_credito REAL DEFAULT 0,
      saldo_actual REAL DEFAULT 0,
      notas TEXT DEFAULT '',
      activo INTEGER DEFAULT 1,
      creado_en TEXT DEFAULT ''
    )
  `);

  await db.execute(`
    CREATE TABLE IF NOT EXISTS cliente_movimientos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      cliente_id INTEGER NOT NULL,
      tipo TEXT NOT NULL,
      monto REAL NOT NULL,
      saldo_despues REAL NOT NULL,
      detalle TEXT DEFAULT '',
      usuario TEXT DEFAULT '',
      fecha TEXT NOT NULL,
      FOREIGN KEY (cliente_id) REFERENCES clientes(id)
    )
  `);

  // 6. TURNOS Y MOVIMIENTOS DE CAJA (Arqueo ciego)
  await db.execute(`
    CREATE TABLE IF NOT EXISTS turnos_caja (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      estado TEXT NOT NULL DEFAULT 'abierto',
      abierto_por TEXT NOT NULL,
      abierto_en TEXT NOT NULL,
      fondo_inicial REAL NOT NULL DEFAULT 0,
      cerrado_por TEXT,
      cerrado_en TEXT,
      efectivo_declarado REAL,
      efectivo_teorico REAL,
      diferencia REAL,
      notas TEXT DEFAULT ''
    )
  `);

  await db.execute(`
    CREATE TABLE IF NOT EXISTS caja_movimientos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      turno_id INTEGER NOT NULL,
      tipo TEXT NOT NULL,
      monto REAL NOT NULL,
      motivo TEXT DEFAULT '',
      usuario TEXT NOT NULL,
      fecha TEXT NOT NULL,
      FOREIGN KEY (turno_id) REFERENCES turnos_caja(id)
    )
  `);

  // 7. COMPROBANTES (cabecera de ticket para reimpresión, medios de pago y anulación)
  await db.execute(`
    CREATE TABLE IF NOT EXISTS comprobantes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      numero INTEGER NOT NULL,
      turno_id INTEGER,
      cliente_id INTEGER,
      cliente_nombre TEXT,
      cajero TEXT NOT NULL,
      subtotal REAL NOT NULL,
      descuento REAL DEFAULT 0,
      total REAL NOT NULL,
      pagos_json TEXT NOT NULL,
      items_json TEXT NOT NULL,
      estado TEXT DEFAULT 'completed',
      motivo_anulacion TEXT,
      fecha TEXT NOT NULL
    )
  `);

  // 8. VENTAS (líneas individuales — conserva esquema original + referencias)
  await db.execute(`
    CREATE TABLE IF NOT EXISTS ventas (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      producto_id INTEGER NOT NULL,
      cantidad REAL NOT NULL,
      precio_unitario REAL NOT NULL,
      total REAL NOT NULL,
      fecha TEXT NOT NULL,
      FOREIGN KEY (producto_id) REFERENCES productos(id)
    )
  `);
  await safeAlter(db, "ALTER TABLE ventas ADD COLUMN comprobante_id INTEGER");
  await safeAlter(db, "ALTER TABLE ventas ADD COLUMN comprobante_num INTEGER");
  await safeAlter(db, "ALTER TABLE ventas ADD COLUMN costo_unitario REAL DEFAULT 0");
  await safeAlter(db, "ALTER TABLE ventas ADD COLUMN cajero TEXT DEFAULT ''");
  await safeAlter(db, "ALTER TABLE ventas ADD COLUMN estado TEXT DEFAULT 'completed'");

  // 9. COMPRAS (listo a futuro para adjuntar foto/PDF de factura en archivo_comprobante)
  await db.execute(`
    CREATE TABLE IF NOT EXISTS compras (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      proveedor_id INTEGER,
      numero_factura TEXT DEFAULT '',
      total REAL DEFAULT 0,
      notas TEXT DEFAULT '',
      archivo_comprobante TEXT DEFAULT '',
      items_json TEXT NOT NULL,
      usuario TEXT DEFAULT '',
      fecha TEXT NOT NULL
    )
  `);

  // 10. PEDIDOS A PROVEEDOR (envíos por WhatsApp y recepción de mercadería)
  await db.execute(`
    CREATE TABLE IF NOT EXISTS pedidos_proveedor (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      proveedor_id INTEGER NOT NULL,
      proveedor_nombre TEXT NOT NULL,
      whatsapp TEXT DEFAULT '',
      mensaje TEXT NOT NULL,
      items_json TEXT NOT NULL,
      estado TEXT DEFAULT 'enviado',
      usuario TEXT DEFAULT '',
      fecha TEXT NOT NULL,
      recibido_en TEXT
    )
  `);

  // 11. AUDITORÍA / MOVIMIENTOS
  await db.execute(`
    CREATE TABLE IF NOT EXISTS movimientos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      producto_id INTEGER,
      tipo TEXT NOT NULL,
      cantidad REAL NOT NULL,
      fecha TEXT NOT NULL,
      detalle TEXT,
      usuario TEXT NOT NULL
    )
  `);

  // 12. CONFIGURACIÓN DEL COMERCIO Y APARIENCIA
  await db.execute(`
    CREATE TABLE IF NOT EXISTS configuracion (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      clave TEXT UNIQUE NOT NULL,
      valor TEXT NOT NULL
    )
  `);

  const defaults = [
    ["logo_base64", ""],
    ["nombre_comercio", "Mi Comercio"],
    ["direccion", ""],
    ["cuit", ""],
    ["moneda", "ARS"],
    ["pie_ticket", "¡Gracias por su compra!"],
    ["tema", "dark"],
    ["apariencia_json", JSON.stringify(DEFAULT_APPEARANCE)],
    ["gemini_api_key", ""],
  ];

  for (const [clave, valor] of defaults) {
    const existing = await db.select("SELECT id FROM configuracion WHERE clave = $1", [clave]);
    if (existing.length === 0) {
      await db.execute("INSERT INTO configuracion (clave, valor) VALUES ($1, $2)", [clave, valor]);
    }
  }

  dbInstance = db;
  return db;
}

export async function getDb() {
  if (!dbInstance) {
    dbInstance = await initDB();
  }
  return dbInstance;
}
