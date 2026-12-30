import { getDb, hashPassword, verifyPassword } from "../db";
import { DEFAULT_APPEARANCE, normalizeAppearance } from "./appearance";
import { isTauriRuntime } from "./external";

const PREVIEW_KEY = "adrev_pos_preview_v1";

function nowIso() {
  return new Date().toISOString();
}

function daysAgoIso(days, hour = 11, minute = 20) {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

function buildSeedPreviewState() {
  const categories = [
    { id: 1, nombre: "Almacén y Despensa", activo: 1 },
    { id: 2, nombre: "Bebidas y Bodega", activo: 1 },
    { id: 3, nombre: "Lácteos y Frescos", activo: 1 },
    { id: 4, nombre: "Fiambres y Panadería", activo: 1 },
    { id: 5, nombre: "Limpieza", activo: 1 },
    { id: 6, nombre: "Kiosco y Golosinas", activo: 1 },
  ];

  const suppliers = [
    {
      id: 1,
      nombre: "Distribuidora Mayorista Sur",
      contacto: "Carlos Méndez (Corredor)",
      whatsapp: "5491155551234",
      email: "pedidos@distsur.com.ar",
      cuit: "30-71458290-3",
      notas: "Pasa los martes y viernes antes de las 11 hs.",
      activo: 1,
      creado_en: daysAgoIso(60),
    },
    {
      id: 2,
      nombre: "Bebidas del Plata SA",
      contacto: "Lucía Gómez (Preventista)",
      whatsapp: "5491166664321",
      email: "ventas@bebidasdelplata.com.ar",
      cuit: "30-69221144-8",
      notas: "Pedido mínimo 2 packs.",
      activo: 1,
      creado_en: daysAgoIso(55),
    },
    {
      id: 3,
      nombre: "Lácteos & Fiambres Pampeanos",
      contacto: "Héctor Rossi",
      whatsapp: "5491144448899",
      email: "hector@pampeanos.com.ar",
      cuit: "20-28445112-4",
      notas: "Entrega refrigerada miércoles y sábado.",
      activo: 1,
      creado_en: daysAgoIso(45),
    },
    {
      id: 4,
      nombre: "Química Hogar SRL",
      contacto: "Valeria Ríos",
      whatsapp: "5491133337711",
      email: "valeria@quimicahogar.com.ar",
      cuit: "30-70998811-2",
      notas: "Pago contra entrega o transferencia.",
      activo: 1,
      creado_en: daysAgoIso(40),
    },
  ];

  const products = [
    { id: 1, nombre: "Yerba Mate Playadito 1 kg", sku: "ALM-001", codigo_barras: "7793704000096", categoria_id: 1, proveedor_id: 1, costo: 3400, precio: 4800, stock: 3, stock_minimo: 10, unidad: "unit", pesable: 0, vencimiento: "", activo: 1 },
    { id: 2, nombre: "Aceite Girasol Natura 1.5 L", sku: "ALM-002", codigo_barras: "7790272001129", categoria_id: 1, proveedor_id: 1, costo: 3000, precio: 4300, stock: 18, stock_minimo: 6, unidad: "unit", pesable: 0, vencimiento: "", activo: 1 },
    { id: 3, nombre: "Fideos Matarazzo Tallarín 500 g", sku: "ALM-003", codigo_barras: "7790070412016", categoria_id: 1, proveedor_id: 1, costo: 920, precio: 1450, stock: 2, stock_minimo: 12, unidad: "unit", pesable: 0, vencimiento: "", activo: 1 },
    { id: 4, nombre: "Azúcar Ledesma Común 1 kg", sku: "ALM-004", codigo_barras: "7790490001013", categoria_id: 1, proveedor_id: 1, costo: 1050, precio: 1550, stock: 24, stock_minimo: 8, unidad: "unit", pesable: 0, vencimiento: "", activo: 1 },
    { id: 5, nombre: "Coca-Cola Original 2.25 L", sku: "BEB-001", codigo_barras: "7790895000997", categoria_id: 2, proveedor_id: 2, costo: 2650, precio: 3800, stock: 4, stock_minimo: 12, unidad: "unit", pesable: 0, vencimiento: "", activo: 1 },
    { id: 6, nombre: "Fernet Branca 750 ml", sku: "BEB-002", codigo_barras: "7790290001025", categoria_id: 2, proveedor_id: 2, costo: 9800, precio: 13500, stock: 14, stock_minimo: 5, unidad: "unit", pesable: 0, vencimiento: "", activo: 1 },
    { id: 7, nombre: "Agua Mineral Villavicencio 2 L", sku: "BEB-003", codigo_barras: "7798062540014", categoria_id: 2, proveedor_id: 2, costo: 1100, precio: 1750, stock: 30, stock_minimo: 10, unidad: "unit", pesable: 0, vencimiento: "", activo: 1 },
    { id: 8, nombre: "Cerveza Quilmes Clásica 1 L", sku: "BEB-004", codigo_barras: "7792798001010", categoria_id: 2, proveedor_id: 2, costo: 2200, precio: 3200, stock: 2, stock_minimo: 12, unidad: "unit", pesable: 0, vencimiento: "", activo: 1 },
    { id: 9, nombre: "Leche Entera La Serenísima 1 L", sku: "LAC-001", codigo_barras: "7790742001003", categoria_id: 3, proveedor_id: 3, costo: 1180, precio: 1750, stock: 16, stock_minimo: 8, unidad: "unit", pesable: 0, vencimiento: daysAgoIso(-10).slice(0, 10), activo: 1 },
    { id: 10, nombre: "Manteca Tonadita 200 g", sku: "LAC-002", codigo_barras: "7792180001025", categoria_id: 3, proveedor_id: 3, costo: 1950, precio: 2800, stock: 11, stock_minimo: 5, unidad: "unit", pesable: 0, vencimiento: daysAgoIso(-20).slice(0, 10), activo: 1 },
    { id: 11, nombre: "Queso Cremoso La Paulina (kg)", sku: "00101", codigo_barras: "00101", categoria_id: 4, proveedor_id: 3, costo: 6900, precio: 9800, stock: 6.5, stock_minimo: 4, unidad: "kg", pesable: 1, vencimiento: daysAgoIso(-12).slice(0, 10), activo: 1 },
    { id: 12, nombre: "Jamón Cocido Paladini (kg)", sku: "00102", codigo_barras: "00102", categoria_id: 4, proveedor_id: 3, costo: 9200, precio: 13400, stock: 1.8, stock_minimo: 3, unidad: "kg", pesable: 1, vencimiento: daysAgoIso(-8).slice(0, 10), activo: 1 },
    { id: 13, nombre: "Pan Criollo Artesanal (kg)", sku: "00103", codigo_barras: "00103", categoria_id: 4, proveedor_id: 3, costo: 1800, precio: 3000, stock: 9, stock_minimo: 4, unidad: "kg", pesable: 1, vencimiento: "", activo: 1 },
    { id: 14, nombre: "Lavandina Ayudín Original 2 L", sku: "LIM-001", codigo_barras: "7791293001021", categoria_id: 5, proveedor_id: 4, costo: 1500, precio: 2300, stock: 3, stock_minimo: 8, unidad: "unit", pesable: 0, vencimiento: "", activo: 1 },
    { id: 15, nombre: "Detergente Magistral Limón 500 ml", sku: "LIM-002", codigo_barras: "7790010574018", categoria_id: 5, proveedor_id: 4, costo: 2100, precio: 3250, stock: 12, stock_minimo: 6, unidad: "unit", pesable: 0, vencimiento: "", activo: 1 },
    { id: 16, nombre: "Alfajor Guaymallén Triple Negro", sku: "KIO-001", codigo_barras: "7790580123456", categoria_id: 6, proveedor_id: 1, costo: 420, precio: 800, stock: 42, stock_minimo: 15, unidad: "unit", pesable: 0, vencimiento: "", activo: 1 },
    { id: 17, nombre: "Café Cabrales Tostado Italiano 1 kg", sku: "ALM-005", codigo_barras: "7790387010018", categoria_id: 1, proveedor_id: 1, costo: 18500, precio: 26900, stock: 7, stock_minimo: 3, unidad: "unit", pesable: 0, vencimiento: "", activo: 1 },
  ];

  const customers = [
    { id: 1, nombre: "Kiosco La Esquina (Juan)", telefono: "5491177771010", email: "", documento: "20-32111444-5", limite_credito: 150000, saldo_actual: 28500, notas: "Abona los lunes.", activo: 1, creado_en: daysAgoIso(30) },
    { id: 2, nombre: "Familia Rodríguez", telefono: "5491188882020", email: "", documento: "27-29888333-1", limite_credito: 80000, saldo_actual: 0, notas: "Vecinos cuadra siguiente.", activo: 1, creado_en: daysAgoIso(22) },
  ];

  const customerMovements = [
    { id: 1, cliente_id: 1, tipo: "fiado", monto: 28500, saldo_despues: 28500, detalle: "Comprobante X #000005", usuario: "admin", fecha: daysAgoIso(3, 17, 10) },
  ];

  const sales = [
    { id: 1, producto_id: 6, cantidad: 2, precio_unitario: 13500, costo_unitario: 9800, total: 27000, fecha: daysAgoIso(0, 10, 15), comprobante_id: 1, comprobante_num: 1, cajero: "admin", estado: "completed" },
    { id: 2, producto_id: 5, cantidad: 4, precio_unitario: 3800, costo_unitario: 2650, total: 15200, fecha: daysAgoIso(0, 10, 15), comprobante_id: 1, comprobante_num: 1, cajero: "admin", estado: "completed" },
    { id: 3, producto_id: 1, cantidad: 5, precio_unitario: 4800, costo_unitario: 3400, total: 24000, fecha: daysAgoIso(1, 16, 40), comprobante_id: 2, comprobante_num: 2, cajero: "admin", estado: "completed" },
    { id: 4, producto_id: 11, cantidad: 2.4, precio_unitario: 9800, costo_unitario: 6900, total: 23520, fecha: daysAgoIso(2, 12, 10), comprobante_id: 3, comprobante_num: 3, cajero: "admin", estado: "completed" },
    { id: 5, producto_id: 8, cantidad: 6, precio_unitario: 3200, costo_unitario: 2200, total: 19200, fecha: daysAgoIso(4, 19, 30), comprobante_id: 4, comprobante_num: 4, cajero: "admin", estado: "completed" },
    { id: 6, producto_id: 2, cantidad: 5, precio_unitario: 4300, costo_unitario: 3000, total: 21500, fecha: daysAgoIso(6, 11, 0), comprobante_id: 5, comprobante_num: 5, cajero: "admin", estado: "completed" },
    { id: 7, producto_id: 14, cantidad: 4, precio_unitario: 2300, costo_unitario: 1500, total: 9200, fecha: daysAgoIso(8, 15, 20), comprobante_id: 6, comprobante_num: 6, cajero: "admin", estado: "completed" },
    { id: 8, producto_id: 16, cantidad: 25, precio_unitario: 800, costo_unitario: 420, total: 20000, fecha: daysAgoIso(11, 18, 0), comprobante_id: 7, comprobante_num: 7, cajero: "admin", estado: "completed" },
    { id: 9, producto_id: 12, cantidad: 1.5, precio_unitario: 13400, costo_unitario: 9200, total: 20100, fecha: daysAgoIso(15, 13, 0), comprobante_id: 8, comprobante_num: 8, cajero: "admin", estado: "completed" },
    { id: 10, producto_id: 9, cantidad: 10, precio_unitario: 1750, costo_unitario: 1180, total: 17500, fecha: daysAgoIso(19, 9, 45), comprobante_id: 9, comprobante_num: 9, cajero: "admin", estado: "completed" },
  ];

  const receipts = [
    { id: 1, numero: 1, turno_id: 1, cliente_id: null, cliente_nombre: null, cajero: "admin", subtotal: 42200, descuento: 0, total: 42200, pagos: [{ metodo: "cash", monto: 22200 }, { metodo: "qr", monto: 20000 }], items: [{ producto_id: 6, nombre: "Fernet Branca 750 ml", cantidad: 2, precio_unitario: 13500, total: 27000 }, { producto_id: 5, nombre: "Coca-Cola Original 2.25 L", cantidad: 4, precio_unitario: 3800, total: 15200 }], estado: "completed", motivo_anulacion: null, fecha: daysAgoIso(0, 10, 15) },
    { id: 2, numero: 2, turno_id: 1, cliente_id: null, cliente_nombre: null, cajero: "admin", subtotal: 24000, descuento: 0, total: 24000, pagos: [{ metodo: "transfer", monto: 24000 }], items: [{ producto_id: 1, nombre: "Yerba Mate Playadito 1 kg", cantidad: 5, precio_unitario: 4800, total: 24000 }], estado: "completed", motivo_anulacion: null, fecha: daysAgoIso(1, 16, 40) },
  ];

  const shifts = [
    { id: 1, estado: "abierto", abierto_por: "admin", abierto_en: daysAgoIso(0, 8, 30), fondo_inicial: 45000, cerrado_por: null, cerrado_en: null, efectivo_declarado: null, efectivo_teorico: null, diferencia: null, notas: "" },
  ];

  const cashMovements = [
    { id: 1, turno_id: 1, tipo: "gasto", monto: 3500, motivo: "Bolsas camiseta mostrador", usuario: "admin", fecha: daysAgoIso(0, 9, 50) },
  ];

  const auditLogs = [
    { id: 1, producto_id: 6, tipo: "VENTA", cantidad: -2, fecha: daysAgoIso(0, 10, 15), detalle: "Ticket #000001", usuario: "admin" },
    { id: 2, producto_id: 1, tipo: "INGRESO", cantidad: 10, fecha: daysAgoIso(2, 9, 0), detalle: "Reposición Distribuidora Sur", usuario: "admin" },
  ];

  return {
    users: [
      { id: 1, username: "admin", password_plain: "admin1967", rol: "CREADOR", nombre_completo: "Administrador Principal", tope_descuento: 100, activo: 1 },
      { id: 2, username: "caja1", password_plain: "caja1234", rol: "EMPLEADO", nombre_completo: "Cajero Mostrador", tope_descuento: 5, activo: 1 },
    ],
    categories,
    suppliers,
    products,
    customers,
    customerMovements,
    shifts,
    cashMovements,
    receipts,
    sales,
    purchases: [],
    supplierOrders: [],
    auditLogs,
    settings: {
      nombre_comercio: "Almacén Río de la Plata",
      direccion: "Av. Rivadavia 4250, CABA",
      cuit: "20-34567890-1",
      moneda: "ARS",
      pie_ticket: "¡Gracias por su compra!",
      logo_base64: "",
      tema: "dark",
      apariencia_json: JSON.stringify(DEFAULT_APPEARANCE),
      gemini_api_key: "",
    },
  };
}

function readPreview() {
  try {
    const raw = localStorage.getItem(PREVIEW_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // Re-seed if corrupted
  }
  const seed = buildSeedPreviewState();
  localStorage.setItem(PREVIEW_KEY, JSON.stringify(seed));
  return seed;
}

function writePreview(state) {
  localStorage.setItem(PREVIEW_KEY, JSON.stringify(state));
}

function nextId(list) {
  return list.reduce((max, item) => Math.max(max, Number(item.id || 0)), 0) + 1;
}

function enrichProducts(products, categories, suppliers) {
  const catMap = new Map(categories.map((c) => [Number(c.id), c.nombre]));
  const supMap = new Map(suppliers.map((s) => [Number(s.id), s.nombre]));
  return products.map((p) => ({
    ...p,
    categoria_nombre: p.categoria_id ? catMap.get(Number(p.categoria_id)) || "Sin rubro" : "Sin rubro",
    proveedor_nombre: p.proveedor_id ? supMap.get(Number(p.proveedor_id)) || "Sin proveedor" : "Sin proveedor",
    costo: Number(p.costo || 0),
    precio: Number(p.precio || 0),
    stock: Number(p.stock || 0),
    stock_minimo: Number(p.stock_minimo ?? 4),
    pesable: Boolean(p.pesable),
  }));
}

export async function authenticateUser(username, password) {
  const uname = String(username || "").trim().toLowerCase();
  if (!uname || !password) return null;

  if (!isTauriRuntime()) {
    const st = readPreview();
    const user = st.users.find(
      (u) => u.activo !== 0 && u.username.toLowerCase() === uname && (u.password_plain === password || u.password_hash === password)
    );
    if (!user) return null;
    return {
      id: user.id,
      username: user.username,
      rol: user.rol,
      nombre_completo: user.nombre_completo || user.username,
      tope_descuento: Number(user.tope_descuento ?? (user.rol === "EMPLEADO" ? 5 : 100)),
    };
  }

  const db = await getDb();
  const rows = await db.select(
    "SELECT id, username, password, rol, nombre_completo, tope_descuento, activo FROM usuarios WHERE LOWER(username) = $1 LIMIT 1",
    [uname]
  );
  if (!rows.length || Number(rows[0].activo ?? 1) === 0) return null;

  const user = rows[0];
  const check = await verifyPassword(password, user.password);
  if (!check.ok) return null;

  if (check.needsUpgrade) {
    const hashed = await hashPassword(password);
    await db.execute("UPDATE usuarios SET password = $1 WHERE id = $2", [hashed, user.id]);
  }

  return {
    id: user.id,
    username: user.username,
    rol: user.rol,
    nombre_completo: user.nombre_completo || user.username,
    tope_descuento: Number(user.tope_descuento ?? (user.rol === "EMPLEADO" ? 5 : 100)),
  };
}

export async function getSettings() {
  if (!isTauriRuntime()) {
    const st = readPreview();
    let appearance = DEFAULT_APPEARANCE;
    try {
      appearance = normalizeAppearance(JSON.parse(st.settings.apariencia_json || "{}"));
    } catch {
      appearance = DEFAULT_APPEARANCE;
    }
    return { ...st.settings, appearance };
  }
  const db = await getDb();
  const rows = await db.select("SELECT clave, valor FROM configuracion");
  const out = {
    nombre_comercio: "Mi Comercio",
    direccion: "",
    cuit: "",
    moneda: "ARS",
    pie_ticket: "¡Gracias por su compra!",
    logo_base64: "",
    tema: "dark",
    apariencia_json: JSON.stringify(DEFAULT_APPEARANCE),
    gemini_api_key: "",
  };
  for (const r of rows) {
    out[r.clave] = r.valor;
  }
  let appearance = DEFAULT_APPEARANCE;
  try {
    appearance = normalizeAppearance(JSON.parse(out.apariencia_json || "{}"));
  } catch {
    appearance = DEFAULT_APPEARANCE;
  }
  return { ...out, appearance };
}

export async function saveSettings(patch) {
  const entries = Object.entries(patch).filter(([k]) => k !== "appearance");
  if (patch.appearance) {
    entries.push(["apariencia_json", JSON.stringify(patch.appearance)]);
  }
  if (!isTauriRuntime()) {
    const st = readPreview();
    for (const [k, v] of entries) {
      st.settings[k] = String(v ?? "");
    }
    writePreview(st);
    return getSettings();
  }
  const db = await getDb();
  for (const [k, v] of entries) {
    await db.execute(
      "INSERT INTO configuracion (clave, valor) VALUES ($1, $2) ON CONFLICT(clave) DO UPDATE SET valor = $2",
      [k, String(v ?? "")]
    );
  }
  return getSettings();
}

export async function listCategories() {
  if (!isTauriRuntime()) {
    return readPreview().categories.filter((c) => c.activo !== 0).sort((a, b) => a.nombre.localeCompare(b.nombre));
  }
  const db = await getDb();
  return db.select("SELECT id, nombre, activo FROM categorias WHERE activo = 1 ORDER BY nombre ASC");
}

export async function saveCategory(nombre) {
  const clean = String(nombre || "").trim();
  if (!clean) throw new Error("El nombre de la categoría es obligatorio.");
  if (!isTauriRuntime()) {
    const st = readPreview();
    const exists = st.categories.find((c) => c.nombre.toLowerCase() === clean.toLowerCase());
    if (exists) {
      exists.activo = 1;
      writePreview(st);
      return exists;
    }
    const row = { id: nextId(st.categories), nombre: clean, activo: 1 };
    st.categories.push(row);
    writePreview(st);
    return row;
  }
  const db = await getDb();
  const res = await db.execute(
    "INSERT INTO categorias (nombre, activo) VALUES ($1, 1) ON CONFLICT(nombre) DO UPDATE SET activo = 1",
    [clean]
  );
  const rows = await db.select("SELECT id, nombre, activo FROM categorias WHERE nombre = $1 LIMIT 1", [clean]);
  return rows[0] || { id: res.lastInsertId, nombre: clean, activo: 1 };
}

export async function listSuppliers() {
  if (!isTauriRuntime()) {
    return readPreview().suppliers.filter((s) => s.activo !== 0).sort((a, b) => a.nombre.localeCompare(b.nombre));
  }
  const db = await getDb();
  return db.select(
    "SELECT id, nombre, contacto, whatsapp, email, cuit, notas, activo, creado_en FROM proveedores WHERE activo = 1 ORDER BY nombre ASC"
  );
}

export async function saveSupplier(data) {
  const clean = {
    nombre: String(data.nombre || "").trim(),
    contacto: String(data.contacto || "").trim(),
    whatsapp: String(data.whatsapp || "").trim(),
    email: String(data.email || "").trim(),
    cuit: String(data.cuit || "").trim(),
    notas: String(data.notas || "").trim(),
  };
  if (!clean.nombre) throw new Error("El nombre del proveedor es obligatorio.");

  if (!isTauriRuntime()) {
    const st = readPreview();
    if (data.id) {
      const idx = st.suppliers.findIndex((s) => Number(s.id) === Number(data.id));
      if (idx >= 0) {
        st.suppliers[idx] = { ...st.suppliers[idx], ...clean };
        writePreview(st);
        return st.suppliers[idx];
      }
    }
    const row = { id: nextId(st.suppliers), ...clean, activo: 1, creado_en: nowIso() };
    st.suppliers.push(row);
    writePreview(st);
    return row;
  }

  const db = await getDb();
  if (data.id) {
    await db.execute(
      "UPDATE proveedores SET nombre=$1, contacto=$2, whatsapp=$3, email=$4, cuit=$5, notas=$6 WHERE id=$7",
      [clean.nombre, clean.contacto, clean.whatsapp, clean.email, clean.cuit, clean.notas, Number(data.id)]
    );
    return { id: Number(data.id), ...clean, activo: 1 };
  }
  const res = await db.execute(
    "INSERT INTO proveedores (nombre, contacto, whatsapp, email, cuit, notas, activo, creado_en) VALUES ($1,$2,$3,$4,$5,$6,1,$7)",
    [clean.nombre, clean.contacto, clean.whatsapp, clean.email, clean.cuit, clean.notas, nowIso()]
  );
  return { id: res.lastInsertId, ...clean, activo: 1, creado_en: nowIso() };
}

export async function deleteSupplier(id) {
  if (!isTauriRuntime()) {
    const st = readPreview();
    const s = st.suppliers.find((x) => Number(x.id) === Number(id));
    if (s) s.activo = 0;
    writePreview(st);
    return;
  }
  const db = await getDb();
  await db.execute("UPDATE proveedores SET activo = 0 WHERE id = $1", [Number(id)]);
}

export async function listProducts() {
  if (!isTauriRuntime()) {
    const st = readPreview();
    const active = st.products.filter((p) => p.activo !== 0).sort((a, b) => a.nombre.localeCompare(b.nombre));
    return enrichProducts(active, st.categories, st.suppliers);
  }
  const db = await getDb();
  const [products, categories, suppliers] = await Promise.all([
    db.select(
      "SELECT id, nombre, sku, codigo_barras, categoria_id, proveedor_id, costo, precio, stock, stock_minimo, unidad, pesable, vencimiento, activo FROM productos WHERE COALESCE(activo, 1) = 1 ORDER BY nombre ASC"
    ),
    db.select("SELECT id, nombre FROM categorias WHERE activo = 1"),
    db.select("SELECT id, nombre FROM proveedores WHERE activo = 1"),
  ]);
  return enrichProducts(products, categories, suppliers);
}

async function logAudit(db, productoId, tipo, cantidad, detalle, usuario) {
  if (!usuario) return;
  if (usuario.rol === "CREADOR" && tipo === "BORRADO_LOG") return;
  await db.execute(
    "INSERT INTO movimientos (producto_id, tipo, cantidad, fecha, detalle, usuario) VALUES ($1, $2, $3, $4, $5, $6)",
    [productoId || null, tipo, Number(cantidad || 0), nowIso(), String(detalle || ""), usuario.username]
  );
}

export async function saveProduct(data, usuario) {
  const row = {
    nombre: String(data.nombre || "").trim(),
    sku: String(data.sku || "").trim(),
    codigo_barras: String(data.codigo_barras || "").trim(),
    categoria_id: data.categoria_id ? Number(data.categoria_id) : null,
    proveedor_id: data.proveedor_id ? Number(data.proveedor_id) : null,
    costo: Math.max(0, Number(data.costo || 0)),
    precio: Math.max(0, Number(data.precio || 0)),
    stock: Number(data.stock ?? 0),
    stock_minimo: Math.max(0, Number(data.stock_minimo ?? 4)),
    unidad: data.unidad || "unit",
    pesable: data.pesable ? 1 : 0,
    vencimiento: String(data.vencimiento || "").trim(),
  };
  if (!row.nombre) throw new Error("El nombre del producto es obligatorio.");

  if (!isTauriRuntime()) {
    const st = readPreview();
    if (data.id) {
      const idx = st.products.findIndex((p) => Number(p.id) === Number(data.id));
      if (idx >= 0) {
        st.products[idx] = { ...st.products[idx], ...row, stock: st.products[idx].stock };
        st.auditLogs.unshift({ id: nextId(st.auditLogs), producto_id: Number(data.id), tipo: "EDICION", cantidad: 0, fecha: nowIso(), detalle: `Editado: ${row.nombre}`, usuario: usuario.username });
        writePreview(st);
        return st.products[idx];
      }
    }
    const created = { id: nextId(st.products), ...row, activo: 1 };
    st.products.push(created);
    st.auditLogs.unshift({ id: nextId(st.auditLogs), producto_id: created.id, tipo: "INGRESO", cantidad: row.stock, fecha: nowIso(), detalle: `Alta producto: ${row.nombre}`, usuario: usuario.username });
    writePreview(st);
    return created;
  }

  const db = await getDb();
  if (data.id) {
    await db.execute(
      `UPDATE productos
       SET nombre=$1, sku=$2, codigo_barras=$3, categoria_id=$4, proveedor_id=$5,
           costo=$6, precio=$7, stock_minimo=$8, unidad=$9, pesable=$10, vencimiento=$11
       WHERE id=$12`,
      [
        row.nombre, row.sku, row.codigo_barras, row.categoria_id, row.proveedor_id,
        row.costo, row.precio, row.stock_minimo, row.unidad, row.pesable, row.vencimiento,
        Number(data.id),
      ]
    );
    await logAudit(db, Number(data.id), "EDICION", 0, `Edición de producto: ${row.nombre}`, usuario);
    return { id: Number(data.id), ...row };
  }

  const res = await db.execute(
    `INSERT INTO productos (nombre, sku, codigo_barras, categoria_id, proveedor_id, costo, precio, stock, stock_minimo, unidad, pesable, vencimiento, activo)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,1)`,
    [
      row.nombre, row.sku, row.codigo_barras, row.categoria_id, row.proveedor_id,
      row.costo, row.precio, row.stock, row.stock_minimo, row.unidad, row.pesable, row.vencimiento,
    ]
  );
  await logAudit(db, res.lastInsertId, "INGRESO", row.stock, `Alta de producto: ${row.nombre}`, usuario);
  return { id: res.lastInsertId, ...row, activo: 1 };
}

export async function adjustStock(productId, delta, motivo, usuario) {
  const numDelta = Number(delta || 0);
  if (numDelta === 0) return;

  if (!isTauriRuntime()) {
    const st = readPreview();
    const p = st.products.find((x) => Number(x.id) === Number(productId));
    if (!p) throw new Error("Producto no encontrado.");
    p.stock = Math.round((Number(p.stock) + numDelta) * 1000) / 1000;
    st.auditLogs.unshift({
      id: nextId(st.auditLogs),
      producto_id: p.id,
      tipo: numDelta > 0 ? "INGRESO" : "AJUSTE",
      cantidad: numDelta,
      fecha: nowIso(),
      detalle: motivo || "Ajuste manual de stock",
      usuario: usuario.username,
    });
    writePreview(st);
    return;
  }

  const db = await getDb();
  await db.execute("UPDATE productos SET stock = stock + $1 WHERE id = $2", [numDelta, Number(productId)]);
  await logAudit(
    db,
    Number(productId),
    numDelta > 0 ? "INGRESO" : "AJUSTE",
    numDelta,
    motivo || "Ajuste manual de stock",
    usuario
  );
}

export async function deleteProduct(product, usuario) {
  if (!isTauriRuntime()) {
    const st = readPreview();
    const p = st.products.find((x) => Number(x.id) === Number(product.id));
    if (p) p.activo = 0;
    st.auditLogs.unshift({
      id: nextId(st.auditLogs),
      producto_id: product.id,
      tipo: "BORRADO",
      cantidad: -Number(product.stock || 0),
      fecha: nowIso(),
      detalle: `Baja lógica: ${product.nombre}`,
      usuario: usuario.username,
    });
    writePreview(st);
    return;
  }
  const db = await getDb();
  await db.execute("UPDATE productos SET activo = 0 WHERE id = $1", [Number(product.id)]);
  await logAudit(db, Number(product.id), "BORRADO", -Number(product.stock || 0), `Baja lógica: ${product.nombre}`, usuario);
}

export async function bulkUpdatePrices({ percent, categoryId, supplierId, roundTo = 10 }, usuario) {
  const factor = 1 + Number(percent || 0) / 100;
  if (!Number.isFinite(factor) || factor <= 0) throw new Error("Porcentaje inválido.");
  const roundPrice = (val) => {
    if (roundTo <= 1) return Math.round(val * 100) / 100;
    return Math.round(val / roundTo) * roundTo;
  };

  if (!isTauriRuntime()) {
    const st = readPreview();
    let count = 0;
    for (const p of st.products) {
      if (p.activo === 0) continue;
      if (categoryId && Number(p.categoria_id) !== Number(categoryId)) continue;
      if (supplierId && Number(p.proveedor_id) !== Number(supplierId)) continue;
      p.precio = roundPrice(Number(p.precio) * factor);
      count += 1;
    }
    st.auditLogs.unshift({
      id: nextId(st.auditLogs),
      producto_id: null,
      tipo: "PRECIOS",
      cantidad: count,
      fecha: nowIso(),
      detalle: `Aumento masivo ${percent}% (${count} productos)`,
      usuario: usuario.username,
    });
    writePreview(st);
    return count;
  }

  const db = await getDb();
  const rows = await listProducts();
  let count = 0;
  for (const p of rows) {
    if (categoryId && Number(p.categoria_id) !== Number(categoryId)) continue;
    if (supplierId && Number(p.proveedor_id) !== Number(supplierId)) continue;
    const nextPrice = roundPrice(Number(p.precio) * factor);
    await db.execute("UPDATE productos SET precio = $1 WHERE id = $2", [nextPrice, p.id]);
    count += 1;
  }
  await logAudit(db, null, "PRECIOS", count, `Actualización masiva ${percent}% (${count} productos)`, usuario);
  return count;
}

export async function listCustomers() {
  if (!isTauriRuntime()) {
    return readPreview().customers.filter((c) => c.activo !== 0).sort((a, b) => a.nombre.localeCompare(b.nombre));
  }
  const db = await getDb();
  return db.select(
    "SELECT id, nombre, telefono, email, documento, limite_credito, saldo_actual, notas, creado_en FROM clientes WHERE activo = 1 ORDER BY nombre ASC"
  );
}

export async function saveCustomer(data) {
  const clean = {
    nombre: String(data.nombre || "").trim(),
    telefono: String(data.telefono || "").trim(),
    email: String(data.email || "").trim(),
    documento: String(data.documento || "").trim(),
    limite_credito: Math.max(0, Number(data.limite_credito || 0)),
    notas: String(data.notas || "").trim(),
  };
  if (!clean.nombre) throw new Error("El nombre del cliente es obligatorio.");

  if (!isTauriRuntime()) {
    const st = readPreview();
    if (data.id) {
      const idx = st.customers.findIndex((c) => Number(c.id) === Number(data.id));
      if (idx >= 0) {
        st.customers[idx] = { ...st.customers[idx], ...clean };
        writePreview(st);
        return st.customers[idx];
      }
    }
    const row = { id: nextId(st.customers), ...clean, saldo_actual: 0, activo: 1, creado_en: nowIso() };
    st.customers.push(row);
    writePreview(st);
    return row;
  }

  const db = await getDb();
  if (data.id) {
    await db.execute(
      "UPDATE clientes SET nombre=$1, telefono=$2, email=$3, documento=$4, limite_credito=$5, notas=$6 WHERE id=$7",
      [clean.nombre, clean.telefono, clean.email, clean.documento, clean.limite_credito, clean.notas, Number(data.id)]
    );
    return { id: Number(data.id), ...clean };
  }
  const res = await db.execute(
    "INSERT INTO clientes (nombre, telefono, email, documento, limite_credito, saldo_actual, notas, activo, creado_en) VALUES ($1,$2,$3,$4,$5,0,$6,1,$7)",
    [clean.nombre, clean.telefono, clean.email, clean.documento, clean.limite_credito, clean.notas, nowIso()]
  );
  return { id: res.lastInsertId, ...clean, saldo_actual: 0 };
}

export async function listCustomerMovements(clienteId) {
  if (!isTauriRuntime()) {
    return readPreview().customerMovements.filter((m) => Number(m.cliente_id) === Number(clienteId)).sort((a, b) => new Date(b.fecha) - new Date(a.fecha));
  }
  const db = await getDb();
  return db.select(
    "SELECT * FROM cliente_movimientos WHERE cliente_id = $1 ORDER BY fecha DESC LIMIT 100",
    [Number(clienteId)]
  );
}

export async function addCustomerPayment(clienteId, monto, detalle, usuario) {
  const numMonto = Math.max(0, Number(monto || 0));
  if (numMonto <= 0) throw new Error("El monto debe ser mayor a 0.");

  if (!isTauriRuntime()) {
    const st = readPreview();
    const c = st.customers.find((x) => Number(x.id) === Number(clienteId));
    if (!c) throw new Error("Cliente no encontrado.");
    c.saldo_actual = Math.max(0, Math.round((Number(c.saldo_actual) - numMonto) * 100) / 100);
    st.customerMovements.unshift({
      id: nextId(st.customerMovements),
      cliente_id: c.id,
      tipo: "pago",
      monto: -numMonto,
      saldo_despues: c.saldo_actual,
      detalle: detalle || "Pago en cuenta corriente",
      usuario: usuario.username,
      fecha: nowIso(),
    });
    writePreview(st);
    return c.saldo_actual;
  }

  const db = await getDb();
  const rows = await db.select("SELECT saldo_actual FROM clientes WHERE id = $1", [Number(clienteId)]);
  if (!rows.length) throw new Error("Cliente no encontrado.");
  const nextBalance = Math.max(0, Math.round((Number(rows[0].saldo_actual || 0) - numMonto) * 100) / 100);
  await db.execute("UPDATE clientes SET saldo_actual = $1 WHERE id = $2", [nextBalance, Number(clienteId)]);
  await db.execute(
    "INSERT INTO cliente_movimientos (cliente_id, tipo, monto, saldo_despues, detalle, usuario, fecha) VALUES ($1,'pago',$2,$3,$4,$5,$6)",
    [Number(clienteId), -numMonto, nextBalance, detalle || "Pago en cuenta corriente", usuario.username, nowIso()]
  );
  return nextBalance;
}

export async function getOpenShift() {
  if (!isTauriRuntime()) {
    const st = readPreview();
    return st.shifts.find((s) => s.estado === "abierto") || null;
  }
  const db = await getDb();
  const rows = await db.select("SELECT * FROM turnos_caja WHERE estado = 'abierto' ORDER BY id DESC LIMIT 1");
  return rows[0] || null;
}

export async function listCashShifts() {
  if (!isTauriRuntime()) {
    return [...readPreview().shifts].sort((a, b) => Number(b.id) - Number(a.id));
  }
  const db = await getDb();
  return db.select("SELECT * FROM turnos_caja ORDER BY id DESC LIMIT 50");
}

export async function listCashMovements(turnoId) {
  if (!isTauriRuntime()) {
    return readPreview().cashMovements.filter((m) => Number(m.turno_id) === Number(turnoId)).sort((a, b) => new Date(b.fecha) - new Date(a.fecha));
  }
  const db = await getDb();
  return db.select("SELECT * FROM caja_movimientos WHERE turno_id = $1 ORDER BY fecha DESC", [Number(turnoId)]);
}

export async function openCashShift(fondoInicial, usuario) {
  const existing = await getOpenShift();
  if (existing) throw new Error("Ya hay un turno de caja abierto.");
  const fondo = Math.max(0, Number(fondoInicial || 0));

  if (!isTauriRuntime()) {
    const st = readPreview();
    const shift = {
      id: nextId(st.shifts),
      estado: "abierto",
      abierto_por: usuario.username,
      abierto_en: nowIso(),
      fondo_inicial: fondo,
      cerrado_por: null,
      cerrado_en: null,
      efectivo_declarado: null,
      efectivo_teorico: null,
      diferencia: null,
      notas: "",
    };
    st.shifts.push(shift);
    writePreview(st);
    return shift;
  }

  const db = await getDb();
  const res = await db.execute(
    "INSERT INTO turnos_caja (estado, abierto_por, abierto_en, fondo_inicial) VALUES ('abierto', $1, $2, $3)",
    [usuario.username, nowIso(), fondo]
  );
  return { id: res.lastInsertId, estado: "abierto", abierto_por: usuario.username, abierto_en: nowIso(), fondo_inicial: fondo };
}

export async function addCashMovement(turnoId, tipo, monto, motivo, usuario) {
  const numMonto = Math.max(0, Number(monto || 0));
  if (numMonto <= 0) throw new Error("El monto debe ser mayor a 0.");

  if (!isTauriRuntime()) {
    const st = readPreview();
    const row = { id: nextId(st.cashMovements), turno_id: Number(turnoId), tipo, monto: numMonto, motivo: motivo || "", usuario: usuario.username, fecha: nowIso() };
    st.cashMovements.unshift(row);
    writePreview(st);
    return row;
  }

  const db = await getDb();
  const res = await db.execute(
    "INSERT INTO caja_movimientos (turno_id, tipo, monto, motivo, usuario, fecha) VALUES ($1,$2,$3,$4,$5,$6)",
    [Number(turnoId), tipo, numMonto, motivo || "", usuario.username, nowIso()]
  );
  return { id: res.lastInsertId, turno_id: Number(turnoId), tipo, monto: numMonto, motivo, usuario: usuario.username, fecha: nowIso() };
}

export async function computeShiftCashSummary(turnoId) {
  const shifts = await listCashShifts();
  const shift = shifts.find((s) => Number(s.id) === Number(turnoId));
  if (!shift) return { fondoInicial: 0, ventasEfectivo: 0, ingresos: 0, gastos: 0, retiros: 0, teorico: 0 };

  const [movs, receipts] = await Promise.all([listCashMovements(turnoId), listReceipts()]);
  const shiftReceipts = receipts.filter(
    (r) => Number(r.turno_id) === Number(turnoId) && r.estado === "completed"
  );
  let ventasEfectivo = 0;
  for (const r of shiftReceipts) {
    for (const p of r.pagos || []) {
      if (p.metodo === "cash") ventasEfectivo += Number(p.monto || 0);
    }
  }
  const ingresos = movs.filter((m) => m.tipo === "ingreso").reduce((s, m) => s + Number(m.monto || 0), 0);
  const gastos = movs.filter((m) => m.tipo === "gasto").reduce((s, m) => s + Number(m.monto || 0), 0);
  const retiros = movs.filter((m) => m.tipo === "retiro").reduce((s, m) => s + Number(m.monto || 0), 0);
  const fondoInicial = Number(shift.fondo_inicial || 0);
  const teorico = Math.round((fondoInicial + ventasEfectivo + ingresos - gastos - retiros) * 100) / 100;
  return { fondoInicial, ventasEfectivo, ingresos, gastos, retiros, teorico };
}

export async function closeCashShift(turnoId, efectivoDeclarado, notas, usuario) {
  const summary = await computeShiftCashSummary(turnoId);
  const declarado = Math.max(0, Number(efectivoDeclarado || 0));
  const diferencia = Math.round((declarado - summary.teorico) * 100) / 100;

  if (!isTauriRuntime()) {
    const st = readPreview();
    const s = st.shifts.find((x) => Number(x.id) === Number(turnoId));
    if (!s) throw new Error("Turno no encontrado.");
    s.estado = "cerrado";
    s.cerrado_por = usuario.username;
    s.cerrado_en = nowIso();
    s.efectivo_declarado = declarado;
    s.efectivo_teorico = summary.teorico;
    s.diferencia = diferencia;
    s.notas = notas || "";
    writePreview(st);
    return s;
  }

  const db = await getDb();
  await db.execute(
    "UPDATE turnos_caja SET estado='cerrado', cerrado_por=$1, cerrado_en=$2, efectivo_declarado=$3, efectivo_teorico=$4, diferencia=$5, notas=$6 WHERE id=$7",
    [usuario.username, nowIso(), declarado, summary.teorico, diferencia, notas || "", Number(turnoId)]
  );
  return { ...summary, efectivo_declarado: declarado, efectivo_teorico: summary.teorico, diferencia };
}

export async function listReceipts() {
  if (!isTauriRuntime()) {
    return [...readPreview().receipts].sort((a, b) => Number(b.id) - Number(a.id));
  }
  const db = await getDb();
  const rows = await db.select("SELECT * FROM comprobantes ORDER BY id DESC LIMIT 100");
  return rows.map((r) => ({
    ...r,
    pagos: safeJson(r.pagos_json, []),
    items: safeJson(r.items_json, []),
  }));
}

function safeJson(str, fallback) {
  try {
    return JSON.parse(str);
  } catch {
    return fallback;
  }
}

export async function completeSale({ turnoId, cliente, items, descuento, pagos, usuario }) {
  const fecha = nowIso();
  const subtotal = Math.round(items.reduce((s, it) => s + Number(it.precio) * Number(it.cantidad), 0) * 100) / 100;
  const desc = Math.max(0, Number(descuento || 0));
  const total = Math.max(0, Math.round((subtotal - desc) * 100) / 100);
  const receiptItems = items.map((it) => ({
    producto_id: Number(it.id),
    nombre: it.nombre,
    cantidad: Number(it.cantidad),
    precio_unitario: Number(it.precio),
    costo_unitario: Number(it.costo || 0),
    total: Math.round(Number(it.precio) * Number(it.cantidad) * 100) / 100,
  }));
  const creditAmount = pagos
    .filter((p) => p.metodo === "credit_account")
    .reduce((s, p) => s + Number(p.monto || 0), 0);

  if (!isTauriRuntime()) {
    const st = readPreview();
    const num = st.receipts.reduce((m, r) => Math.max(m, Number(r.numero || 0)), 0) + 1;
    const compId = nextId(st.receipts);
    const receipt = {
      id: compId,
      numero: num,
      turno_id: turnoId ? Number(turnoId) : null,
      cliente_id: cliente ? Number(cliente.id) : null,
      cliente_nombre: cliente ? cliente.nombre : null,
      cliente_telefono: cliente ? cliente.telefono : null,
      cajero: usuario.username,
      subtotal,
      descuento: desc,
      total,
      pagos,
      items: receiptItems,
      estado: "completed",
      motivo_anulacion: null,
      fecha,
    };
    st.receipts.unshift(receipt);

    for (const it of receiptItems) {
      st.sales.push({
        id: nextId(st.sales),
        producto_id: it.producto_id,
        cantidad: it.cantidad,
        precio_unitario: it.precio_unitario,
        costo_unitario: it.costo_unitario,
        total: it.total,
        fecha,
        comprobante_id: compId,
        comprobante_num: num,
        cajero: usuario.username,
        estado: "completed",
      });
      const prod = st.products.find((p) => Number(p.id) === it.producto_id);
      if (prod) prod.stock = Math.max(0, Math.round((Number(prod.stock) - it.cantidad) * 1000) / 1000);
      st.auditLogs.unshift({
        id: nextId(st.auditLogs),
        producto_id: it.producto_id,
        tipo: "VENTA",
        cantidad: -it.cantidad,
        fecha,
        detalle: `Comprobante X #${String(num).padStart(6, "0")}`,
        usuario: usuario.username,
      });
    }

    if (cliente && creditAmount > 0) {
      const c = st.customers.find((x) => Number(x.id) === Number(cliente.id));
      if (c) {
        c.saldo_actual = Math.round((Number(c.saldo_actual || 0) + creditAmount) * 100) / 100;
        st.customerMovements.unshift({
          id: nextId(st.customerMovements),
          cliente_id: c.id,
          tipo: "fiado",
          monto: creditAmount,
          saldo_despues: c.saldo_actual,
          detalle: `Comprobante X #${String(num).padStart(6, "0")}`,
          usuario: usuario.username,
          fecha,
        });
      }
    }

    writePreview(st);
    return receipt;
  }

  const db = await getDb();
  const maxRows = await db.select("SELECT COALESCE(MAX(numero), 0) AS max_num FROM comprobantes");
  const num = Number(maxRows[0]?.max_num || 0) + 1;
  const compRes = await db.execute(
    `INSERT INTO comprobantes (numero, turno_id, cliente_id, cliente_nombre, cajero, subtotal, descuento, total, pagos_json, items_json, estado, fecha)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'completed',$11)`,
    [
      num,
      turnoId ? Number(turnoId) : null,
      cliente ? Number(cliente.id) : null,
      cliente ? cliente.nombre : null,
      usuario.username,
      subtotal,
      desc,
      total,
      JSON.stringify(pagos),
      JSON.stringify(receiptItems),
      fecha,
    ]
  );
  const compId = compRes.lastInsertId;

  for (const it of receiptItems) {
    await db.execute(
      `INSERT INTO ventas (producto_id, cantidad, precio_unitario, costo_unitario, total, fecha, comprobante_id, comprobante_num, cajero, estado)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'completed')`,
      [it.producto_id, it.cantidad, it.precio_unitario, it.costo_unitario, it.total, fecha, compId, num, usuario.username]
    );
    await db.execute("UPDATE productos SET stock = stock - $1 WHERE id = $2", [it.cantidad, it.producto_id]);
    await logAudit(db, it.producto_id, "VENTA", -it.cantidad, `Comprobante X #${String(num).padStart(6, "0")}`, usuario);
  }

  if (cliente && creditAmount > 0) {
    const cRows = await db.select("SELECT saldo_actual FROM clientes WHERE id = $1", [Number(cliente.id)]);
    const nextBal = Math.round((Number(cRows[0]?.saldo_actual || 0) + creditAmount) * 100) / 100;
    await db.execute("UPDATE clientes SET saldo_actual = $1 WHERE id = $2", [nextBal, Number(cliente.id)]);
    await db.execute(
      "INSERT INTO cliente_movimientos (cliente_id, tipo, monto, saldo_despues, detalle, usuario, fecha) VALUES ($1,'fiado',$2,$3,$4,$5,$6)",
      [Number(cliente.id), creditAmount, nextBal, `Comprobante X #${String(num).padStart(6, "0")}`, usuario.username, fecha]
    );
  }

  return {
    id: compId,
    numero: num,
    turno_id: turnoId ? Number(turnoId) : null,
    cliente_id: cliente ? Number(cliente.id) : null,
    cliente_nombre: cliente ? cliente.nombre : null,
    cliente_telefono: cliente ? cliente.telefono : null,
    cajero: usuario.username,
    subtotal,
    descuento: desc,
    total,
    pagos,
    items: receiptItems,
    estado: "completed",
    fecha,
  };
}

export async function voidSale(receipt, reason, usuario) {
  const motivo = String(reason || "Anulación manual").trim();
  const creditAmount = (receipt.pagos || [])
    .filter((p) => p.metodo === "credit_account")
    .reduce((s, p) => s + Number(p.monto || 0), 0);

  if (!isTauriRuntime()) {
    const st = readPreview();
    const r = st.receipts.find((x) => Number(x.id) === Number(receipt.id));
    if (!r || r.estado === "voided") return;
    r.estado = "voided";
    r.motivo_anulacion = motivo;
    for (const s of st.sales) {
      if (Number(s.comprobante_id) === Number(receipt.id)) s.estado = "voided";
    }
    for (const it of r.items || []) {
      const p = st.products.find((x) => Number(x.id) === Number(it.producto_id));
      if (p) p.stock = Math.round((Number(p.stock) + Number(it.cantidad)) * 1000) / 1000;
      st.auditLogs.unshift({
        id: nextId(st.auditLogs),
        producto_id: it.producto_id,
        tipo: "ANULACION",
        cantidad: Number(it.cantidad),
        fecha: nowIso(),
        detalle: `Anulación #${String(r.numero).padStart(6, "0")}: ${motivo}`,
        usuario: usuario.username,
      });
    }
    if (r.cliente_id && creditAmount > 0) {
      const c = st.customers.find((x) => Number(x.id) === Number(r.cliente_id));
      if (c) {
        c.saldo_actual = Math.max(0, Math.round((Number(c.saldo_actual) - creditAmount) * 100) / 100);
        st.customerMovements.unshift({
          id: nextId(st.customerMovements),
          cliente_id: c.id,
          tipo: "anulacion",
          monto: -creditAmount,
          saldo_despues: c.saldo_actual,
          detalle: `Anulación #${String(r.numero).padStart(6, "0")}`,
          usuario: usuario.username,
          fecha: nowIso(),
        });
      }
    }
    writePreview(st);
    return;
  }

  const db = await getDb();
  await db.execute("UPDATE comprobantes SET estado='voided', motivo_anulacion=$1 WHERE id=$2", [motivo, Number(receipt.id)]);
  await db.execute("UPDATE ventas SET estado='voided' WHERE comprobante_id=$1", [Number(receipt.id)]);
  for (const it of receipt.items || []) {
    await db.execute("UPDATE productos SET stock = stock + $1 WHERE id = $2", [Number(it.cantidad), Number(it.producto_id)]);
    await logAudit(db, Number(it.producto_id), "ANULACION", Number(it.cantidad), `Anulación #${String(receipt.numero).padStart(6, "0")}: ${motivo}`, usuario);
  }
  if (receipt.cliente_id && creditAmount > 0) {
    const cRows = await db.select("SELECT saldo_actual FROM clientes WHERE id = $1", [Number(receipt.cliente_id)]);
    const nextBal = Math.max(0, Math.round((Number(cRows[0]?.saldo_actual || 0) - creditAmount) * 100) / 100);
    await db.execute("UPDATE clientes SET saldo_actual = $1 WHERE id = $2", [nextBal, Number(receipt.cliente_id)]);
    await db.execute(
      "INSERT INTO cliente_movimientos (cliente_id, tipo, monto, saldo_despues, detalle, usuario, fecha) VALUES ($1,'anulacion',$2,$3,$4,$5,$6)",
      [Number(receipt.cliente_id), -creditAmount, nextBal, `Anulación #${String(receipt.numero).padStart(6, "0")}`, usuario.username, nowIso()]
    );
  }
}

export async function listSalesForAnalytics() {
  if (!isTauriRuntime()) {
    const st = readPreview();
    const catMap = new Map(st.categories.map((c) => [Number(c.id), c.nombre]));
    const prodMap = new Map(st.products.map((p) => [Number(p.id), p]));
    return st.sales
      .filter((s) => s.estado !== "voided")
      .map((s) => {
        const p = prodMap.get(Number(s.producto_id));
        return {
          ...s,
          producto_nombre: p?.nombre || "Producto",
          codigo_barras: p?.codigo_barras || "",
          categoria_id: p?.categoria_id ?? null,
          categoria_nombre: p?.categoria_id ? catMap.get(Number(p.categoria_id)) || "Sin rubro" : "Sin rubro",
          costo_total: Number(s.costo_unitario ?? p?.costo ?? 0) * Number(s.cantidad || 0),
        };
      });
  }

  const db = await getDb();
  const rows = await db.select(`
    SELECT v.*, p.nombre AS producto_nombre, p.codigo_barras, p.categoria_id, p.costo AS prod_costo,
           c.nombre AS categoria_nombre
    FROM ventas v
    LEFT JOIN productos p ON v.producto_id = p.id
    LEFT JOIN categorias c ON p.categoria_id = c.id
    WHERE COALESCE(v.estado, 'completed') != 'voided'
    ORDER BY v.fecha ASC
  `);
  return rows.map((r) => ({
    ...r,
    categoria_nombre: r.categoria_nombre || "Sin rubro",
    costo_total: Number(r.costo_unitario || r.prod_costo || 0) * Number(r.cantidad || 0),
  }));
}

export async function listAuditLogs() {
  if (!isTauriRuntime()) {
    const st = readPreview();
    const prodMap = new Map(st.products.map((p) => [Number(p.id), p.nombre]));
    return [...st.auditLogs]
      .sort((a, b) => new Date(b.fecha) - new Date(a.fecha))
      .map((m) => ({ ...m, producto: m.producto_id ? prodMap.get(Number(m.producto_id)) || "N/A" : "Sistema" }));
  }
  const db = await getDb();
  return db.select(`
    SELECT m.id, m.producto_id, m.tipo, m.cantidad, m.fecha, m.detalle, m.usuario,
           COALESCE(p.nombre, 'Sistema') AS producto
    FROM movimientos m
    LEFT JOIN productos p ON m.producto_id = p.id
    ORDER BY m.fecha DESC
    LIMIT 300
  `);
}

export async function deleteAuditLog(id) {
  if (!isTauriRuntime()) {
    const st = readPreview();
    st.auditLogs = st.auditLogs.filter((m) => Number(m.id) !== Number(id));
    writePreview(st);
    return;
  }
  const db = await getDb();
  await db.execute("DELETE FROM movimientos WHERE id = $1", [Number(id)]);
}

export async function listUsers() {
  if (!isTauriRuntime()) {
    return readPreview().users.filter((u) => u.rol !== "CREADOR");
  }
  const db = await getDb();
  return db.select(
    "SELECT id, username, rol, nombre_completo, tope_descuento, COALESCE(activo, 1) AS activo FROM usuarios WHERE rol != 'CREADOR' ORDER BY rol ASC, username ASC"
  );
}

export async function createUser({ username, password, rol, nombre_completo, tope_descuento }) {
  const uname = String(username || "").trim().toLowerCase().replace(/\s+/g, "");
  if (!uname || !password || String(password).length < 4) {
    throw new Error("Usuario y contraseña (mín. 4 caracteres) son obligatorios.");
  }

  if (!isTauriRuntime()) {
    const st = readPreview();
    if (st.users.some((u) => u.username.toLowerCase() === uname)) {
      throw new Error("El nombre de usuario ya está en uso.");
    }
    const row = {
      id: nextId(st.users),
      username: uname,
      password_plain: String(password),
      rol,
      nombre_completo: String(nombre_completo || uname).trim(),
      tope_descuento: Math.min(100, Math.max(0, Number(tope_descuento ?? 5))),
      activo: 1,
    };
    st.users.push(row);
    writePreview(st);
    return row;
  }

  const db = await getDb();
  const exists = await db.select("SELECT id FROM usuarios WHERE LOWER(username) = $1", [uname]);
  if (exists.length > 0) throw new Error("El nombre de usuario ya está en uso.");
  const hashed = await hashPassword(password);
  const res = await db.execute(
    "INSERT INTO usuarios (username, password, rol, nombre_completo, tope_descuento, activo) VALUES ($1,$2,$3,$4,$5,1)",
    [uname, hashed, rol, String(nombre_completo || uname).trim(), Math.min(100, Math.max(0, Number(tope_descuento ?? 5)))]
  );
  return { id: res.lastInsertId, username: uname, rol };
}

export async function resetUserPassword(userId, newPassword) {
  if (!newPassword || String(newPassword).length < 4) {
    throw new Error("La contraseña debe tener al menos 4 caracteres.");
  }
  if (!isTauriRuntime()) {
    const st = readPreview();
    const u = st.users.find((x) => Number(x.id) === Number(userId));
    if (u) u.password_plain = String(newPassword);
    writePreview(st);
    return;
  }
  const db = await getDb();
  const hashed = await hashPassword(newPassword);
  await db.execute("UPDATE usuarios SET password = $1 WHERE id = $2", [hashed, Number(userId)]);
}

export async function deleteUser(id) {
  if (!isTauriRuntime()) {
    const st = readPreview();
    st.users = st.users.filter((u) => Number(u.id) !== Number(id));
    writePreview(st);
    return;
  }
  const db = await getDb();
  await db.execute("DELETE FROM usuarios WHERE id = $1 AND rol != 'CREADOR'", [Number(id)]);
}

export async function listSupplierOrders() {
  if (!isTauriRuntime()) {
    return [...readPreview().supplierOrders].sort((a, b) => Number(b.id) - Number(a.id));
  }
  const db = await getDb();
  const rows = await db.select("SELECT * FROM pedidos_proveedor ORDER BY id DESC LIMIT 100");
  return rows.map((r) => ({ ...r, items: safeJson(r.items_json, []) }));
}

export async function createSupplierOrder({ supplier, items, mensaje, usuario }) {
  const row = {
    proveedor_id: Number(supplier.id),
    proveedor_nombre: supplier.nombre,
    whatsapp: supplier.whatsapp || "",
    mensaje,
    items,
    estado: "enviado",
    usuario: usuario.username,
    fecha: nowIso(),
    recibido_en: null,
  };
  if (!isTauriRuntime()) {
    const st = readPreview();
    const created = { id: nextId(st.supplierOrders), ...row };
    st.supplierOrders.unshift(created);
    writePreview(st);
    return created;
  }
  const db = await getDb();
  const res = await db.execute(
    "INSERT INTO pedidos_proveedor (proveedor_id, proveedor_nombre, whatsapp, mensaje, items_json, estado, usuario, fecha) VALUES ($1,$2,$3,$4,$5,'enviado',$6,$7)",
    [row.proveedor_id, row.proveedor_nombre, row.whatsapp, row.mensaje, JSON.stringify(items), row.usuario, row.fecha]
  );
  return { id: res.lastInsertId, ...row };
}

export async function receiveSupplierOrder(order, usuario) {
  const fecha = nowIso();
  const items = order.items || [];
  const totalEst = items.reduce((s, it) => s + Number(it.costo || 0) * Number(it.cantidad || 0), 0);

  if (!isTauriRuntime()) {
    const st = readPreview();
    const o = st.supplierOrders.find((x) => Number(x.id) === Number(order.id));
    if (!o || o.estado === "recibido") return;
    o.estado = "recibido";
    o.recibido_en = fecha;
    for (const it of items) {
      const p = st.products.find((x) => Number(x.id) === Number(it.producto_id));
      if (p) p.stock = Math.round((Number(p.stock) + Number(it.cantidad)) * 1000) / 1000;
      st.auditLogs.unshift({
        id: nextId(st.auditLogs),
        producto_id: it.producto_id,
        tipo: "INGRESO",
        cantidad: Number(it.cantidad),
        fecha,
        detalle: `Recepción pedido #${order.id} (${order.proveedor_nombre})`,
        usuario: usuario.username,
      });
    }
    st.purchases.unshift({
      id: nextId(st.purchases),
      proveedor_id: order.proveedor_id,
      proveedor_nombre: order.proveedor_nombre,
      numero_factura: `PED-${order.id}`,
      total: totalEst,
      notas: "Generado al recibir pedido WhatsApp",
      archivo_comprobante: "",
      items,
      usuario: usuario.username,
      fecha,
    });
    writePreview(st);
    return;
  }

  const db = await getDb();
  await db.execute("UPDATE pedidos_proveedor SET estado='recibido', recibido_en=$1 WHERE id=$2", [fecha, Number(order.id)]);
  for (const it of items) {
    await db.execute("UPDATE productos SET stock = stock + $1 WHERE id = $2", [Number(it.cantidad), Number(it.producto_id)]);
    await logAudit(db, Number(it.producto_id), "INGRESO", Number(it.cantidad), `Recepción pedido #${order.id} (${order.proveedor_nombre})`, usuario);
  }
  await db.execute(
    "INSERT INTO compras (proveedor_id, numero_factura, total, notas, archivo_comprobante, items_json, usuario, fecha) VALUES ($1,$2,$3,$4,'',$5,$6,$7)",
    [Number(order.proveedor_id), `PED-${order.id}`, totalEst, "Generado desde pedido WhatsApp", JSON.stringify(items), usuario.username, fecha]
  );
}

export async function listPurchases() {
  if (!isTauriRuntime()) {
    return [...readPreview().purchases].sort((a, b) => Number(b.id) - Number(a.id));
  }
  const db = await getDb();
  const rows = await db.select(`
    SELECT c.*, p.nombre AS proveedor_nombre
    FROM compras c
    LEFT JOIN proveedores p ON c.proveedor_id = p.id
    ORDER BY c.id DESC LIMIT 100
  `);
  return rows.map((r) => ({ ...r, items: safeJson(r.items_json, []) }));
}

export async function registerPurchase({
  proveedorId,
  proveedorNombre,
  numeroFactura,
  items,
  notas,
  archivoComprobante = "",
  usuario,
}) {
  const fecha = nowIso();
  const total = Math.round(items.reduce((s, it) => s + Number(it.costo || 0) * Number(it.cantidad || 0), 0) * 100) / 100;

  if (!isTauriRuntime()) {
    const st = readPreview();
    st.purchases.unshift({
      id: nextId(st.purchases),
      proveedor_id: proveedorId ? Number(proveedorId) : null,
      proveedor_nombre: proveedorNombre || "Proveedor",
      numero_factura: numeroFactura || "",
      total,
      notas: notas || "",
      archivo_comprobante: archivoComprobante || "",
      items,
      usuario: usuario.username,
      fecha,
    });
    for (const it of items) {
      const p = st.products.find((x) => Number(x.id) === Number(it.producto_id));
      if (p) {
        p.stock = Math.round((Number(p.stock) + Number(it.cantidad)) * 1000) / 1000;
        if (Number(it.costo) > 0) p.costo = Number(it.costo);
      }
      st.auditLogs.unshift({
        id: nextId(st.auditLogs),
        producto_id: it.producto_id,
        tipo: "COMPRA",
        cantidad: Number(it.cantidad),
        fecha,
        detalle: `Compra ${numeroFactura || "S/N"} (${proveedorNombre || "Proveedor"})`,
        usuario: usuario.username,
      });
    }
    writePreview(st);
    return;
  }

  const db = await getDb();
  await db.execute(
    "INSERT INTO compras (proveedor_id, numero_factura, total, notas, archivo_comprobante, items_json, usuario, fecha) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)",
    [
      proveedorId ? Number(proveedorId) : null,
      numeroFactura || "",
      total,
      notas || "",
      archivoComprobante || "",
      JSON.stringify(items),
      usuario.username,
      fecha,
    ]
  );
  for (const it of items) {
    if (Number(it.costo) > 0) {
      await db.execute("UPDATE productos SET stock = stock + $1, costo = $2 WHERE id = $3", [Number(it.cantidad), Number(it.costo), Number(it.producto_id)]);
    } else {
      await db.execute("UPDATE productos SET stock = stock + $1 WHERE id = $2", [Number(it.cantidad), Number(it.producto_id)]);
    }
    await logAudit(db, Number(it.producto_id), "COMPRA", Number(it.cantidad), `Compra ${numeroFactura || "S/N"}`, usuario);
  }
}

export async function exportSnapshot() {
  const [settings, categories, suppliers, products, customers, sales, shifts] = await Promise.all([
    getSettings(),
    listCategories(),
    listSuppliers(),
    listProducts(),
    listCustomers(),
    listSalesForAnalytics(),
    listCashShifts(),
  ]);
  return { settings, categories, suppliers, products, customers, sales, shifts };
}

export async function importAdrevExchangeJson(payload, usuario) {
  if (!payload || payload.schemaVersion !== "adrev-exchange-v1") {
    throw new Error("El archivo no corresponde al formato compatible adrev-exchange-v1.");
  }

  const catNameToId = new Map();
  const supNameToId = new Map();
  let catsCreated = 0;
  let supsCreated = 0;
  let prodsImported = 0;
  let custImported = 0;

  for (const c of payload.categories || []) {
    if (!c.name) continue;
    const saved = await saveCategory(c.name);
    catNameToId.set(c.name.toLowerCase(), saved.id);
    catsCreated += 1;
  }

  const existingSuppliers = await listSuppliers();
  existingSuppliers.forEach((s) => supNameToId.set(s.nombre.toLowerCase(), s.id));
  for (const s of payload.suppliers || []) {
    if (!s.name || supNameToId.has(s.name.toLowerCase())) continue;
    const saved = await saveSupplier({
      nombre: s.name,
      contacto: s.contact_name || "",
      whatsapp: s.phone || "",
      email: s.email || "",
      cuit: s.tax_id || "",
      notas: s.notes || "",
    });
    supNameToId.set(s.name.toLowerCase(), saved.id);
    supsCreated += 1;
  }

  const existingProducts = await listProducts();
  const byBarcode = new Map(existingProducts.filter((p) => p.codigo_barras).map((p) => [p.codigo_barras.toLowerCase(), p]));
  const byName = new Map(existingProducts.map((p) => [p.nombre.toLowerCase(), p]));

  for (const p of payload.products || []) {
    if (!p.name) continue;
    const match = (p.barcode && byBarcode.get(String(p.barcode).toLowerCase())) || byName.get(String(p.name).toLowerCase());
    if (match) continue;
    await saveProduct(
      {
        nombre: p.name,
        sku: p.sku || "",
        codigo_barras: p.barcode || "",
        categoria_id: p.category_name ? catNameToId.get(String(p.category_name).toLowerCase()) || null : null,
        proveedor_id: p.supplier_name ? supNameToId.get(String(p.supplier_name).toLowerCase()) || null : null,
        costo: Number(p.cost_price || 0),
        precio: Number(p.sale_price || 0),
        stock: Number(p.stock_qty || 0),
        stock_minimo: Number(p.min_stock_qty ?? 4),
        unidad: p.unit_type || "unit",
        pesable: Boolean(p.is_weighable),
        vencimiento: p.expiration_date || "",
      },
      usuario
    );
    prodsImported += 1;
  }

  const existingCusts = await listCustomers();
  const custNames = new Set(existingCusts.map((c) => c.nombre.toLowerCase()));
  for (const c of payload.customers || []) {
    if (!c.name || custNames.has(c.name.toLowerCase())) continue;
    await saveCustomer({
      nombre: c.name,
      telefono: c.phone || "",
      email: c.email || "",
      documento: c.tax_id || "",
      limite_credito: Number(c.credit_limit || 0),
      notas: c.notes || "",
    });
    custImported += 1;
  }

  return { catsCreated, supsCreated, prodsImported, custImported };
}
