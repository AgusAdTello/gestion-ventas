import ExcelJS from "exceljs";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { formatDateTime, formatMoney } from "./format";

export const PAYMENT_METHOD_LABELS = {
  cash: "Efectivo",
  debit: "Débito",
  credit: "Crédito",
  transfer: "Transferencia",
  qr: "QR / Billetera",
  credit_account: "Cuenta Corriente",
};

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function styleHeaderRow(row, fillHex = "FF121315") {
  row.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 11 };
  row.fill = { type: "pattern", pattern: "solid", fgColor: { argb: fillHex } };
  row.alignment = { vertical: "middle", horizontal: "center" };
  row.height = 24;
}

/**
 * Ticket PDF usando `autoTable(doc, ...)` (compatible con jspdf-autotable v5+).
 */
export function generateReceiptPdf({
  receipt,
  companyName = "ADREV-POS",
  companyAddress = "",
  companyTaxId = "",
  ticketFooter = "¡Gracias por su compra!",
  logoBase64 = "",
  currency = "ARS",
}) {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  let currentY = 14;

  if (logoBase64 && logoBase64.startsWith("data:image/")) {
    try {
      const format = logoBase64.includes("image/png") ? "PNG" : "JPEG";
      doc.addImage(logoBase64, format, pageWidth / 2 - 14, currentY, 28, 28);
      currentY += 32;
    } catch {
      // Omit broken logo
    }
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.text(companyName || "COMPROBANTE DE VENTA", pageWidth / 2, currentY, { align: "center" });
  currentY += 6;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  if (companyAddress) {
    doc.text(companyAddress, pageWidth / 2, currentY, { align: "center" });
    currentY += 4.5;
  }
  if (companyTaxId) {
    doc.text(`CUIT: ${companyTaxId}`, pageWidth / 2, currentY, { align: "center" });
    currentY += 4.5;
  }

  const numStr = String(receipt.numero || receipt.id || 0).padStart(6, "0");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text(`COMPROBANTE X #${numStr}`, 14, currentY + 6);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.text(`Fecha: ${formatDateTime(receipt.fecha)}`, 14, currentY + 12);
  doc.text(`Cajero: ${receipt.cajero || "—"}`, 14, currentY + 17);
  if (receipt.cliente_nombre) {
    doc.text(`Cliente: ${receipt.cliente_nombre}`, 14, currentY + 22);
    currentY += 5;
  }

  const rows = (receipt.items || []).map((it) => [
    String(it.cantidad),
    it.nombre,
    formatMoney(it.precio_unitario, currency),
    formatMoney(it.total, currency),
  ]);

  const footerRows = [];
  if (Number(receipt.descuento || 0) > 0) {
    footerRows.push(["", "", "DESCUENTO:", `-${formatMoney(receipt.descuento, currency)}`]);
  }
  footerRows.push(["", "", "TOTAL A PAGAR:", formatMoney(receipt.total, currency)]);

  autoTable(doc, {
    head: [["Cant.", "Descripción", "Precio Unit.", "Subtotal"]],
    body: rows,
    foot: footerRows,
    startY: currentY + 22,
    theme: "grid",
    styles: { font: "helvetica", fontSize: 9.5, cellPadding: 2.5 },
    headStyles: { fillColor: [18, 19, 21], textColor: 255, fontStyle: "bold" },
    footStyles: { fillColor: [240, 242, 240], textColor: 18, fontStyle: "bold", halign: "right" },
    columnStyles: {
      0: { halign: "center", cellWidth: 18 },
      2: { halign: "right", cellWidth: 32 },
      3: { halign: "right", cellWidth: 32 },
    },
  });

  let finalY = doc.lastAutoTable?.finalY ?? currentY + 50;

  if (Array.isArray(receipt.pagos) && receipt.pagos.length > 0) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.text("Medios de pago:", 14, finalY + 8);
    doc.setFont("helvetica", "normal");
    receipt.pagos.forEach((p, idx) => {
      const label = PAYMENT_METHOD_LABELS[p.metodo] || p.metodo;
      doc.text(`${label}: ${formatMoney(p.monto, currency)}`, 14, finalY + 13 + idx * 4.5);
    });
    finalY += 13 + receipt.pagos.length * 4.5;
  }

  doc.setFont("helvetica", "italic");
  doc.setFontSize(9.5);
  doc.text(ticketFooter || "¡Gracias por su compra!", pageWidth / 2, finalY + 10, { align: "center" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(110);
  doc.text(
    "Documento interno no válido como factura fiscal · Emitido con adrev.pos",
    pageWidth / 2,
    finalY + 16,
    { align: "center" }
  );

  doc.save(`Comprobante_${numStr}.pdf`);
}

export async function exportSalesExcel({
  sales = [],
  sectors = [],
  products = [],
  rangeLabel = "Período",
  currency = "ARS",
  companyName = "ADREV-POS",
}) {
  const wb = new ExcelJS.Workbook();
  wb.creator = "adrev.pos";
  wb.created = new Date();

  const totalRevenue = sales.reduce((s, x) => s + Number(x.total || 0), 0);
  const totalCost = sales.reduce((s, x) => s + Number(x.costo_total || 0), 0);
  const totalProfit = totalRevenue - totalCost;

  const summary = wb.addWorksheet("Resumen");
  summary.columns = [
    { header: "Indicador", key: "k", width: 32 },
    { header: "Valor", key: "v", width: 24 },
  ];
  styleHeaderRow(summary.getRow(1));
  summary.addRow({ k: "Comercio", v: companyName });
  summary.addRow({ k: "Período", v: rangeLabel });
  summary.addRow({ k: "Moneda", v: currency });
  summary.addRow({ k: "Total Facturado", v: Math.round(totalRevenue * 100) / 100 });
  summary.addRow({ k: "Costo Estimado", v: Math.round(totalCost * 100) / 100 });
  summary.addRow({ k: "Ganancia Estimada", v: Math.round(totalProfit * 100) / 100 });
  summary.addRow({ k: "Cantidad de Ítems Vendidos", v: sales.length });
  summary.addRow({ k: "Productos en Catálogo", v: products.length });

  const wsSales = wb.addWorksheet("Ventas");
  wsSales.columns = [
    { header: "Fecha", key: "fecha", width: 20 },
    { header: "Comprobante", key: "comp", width: 14 },
    { header: "Producto", key: "prod", width: 32 },
    { header: "Sector / Rubro", key: "cat", width: 20 },
    { header: "Cantidad", key: "qty", width: 12 },
    { header: "P. Unitario", key: "pu", width: 14 },
    { header: "Total", key: "total", width: 15 },
    { header: "Ganancia", key: "profit", width: 15 },
    { header: "Cajero", key: "cajero", width: 16 },
  ];
  styleHeaderRow(wsSales.getRow(1));
  sales.forEach((s) => {
    wsSales.addRow({
      fecha: formatDateTime(s.fecha),
      comp: s.comprobante_num ? `#${String(s.comprobante_num).padStart(6, "0")}` : "—",
      prod: s.producto_nombre,
      cat: s.categoria_nombre || "Sin rubro",
      qty: Number(s.cantidad || 0),
      pu: Number(s.precio_unitario || 0),
      total: Number(s.total || 0),
      profit: Math.round((Number(s.total || 0) - Number(s.costo_total || 0)) * 100) / 100,
      cajero: s.cajero || "—",
    });
  });

  const wsSectors = wb.addWorksheet("Por_Sector");
  wsSectors.columns = [
    { header: "Sector / Rubro", key: "name", width: 26 },
    { header: "Tickets", key: "tickets", width: 12 },
    { header: "Unidades / kg", key: "units", width: 16 },
    { header: "Facturación", key: "rev", width: 16 },
    { header: "% Total", key: "pct", width: 12 },
    { header: "Ganancia", key: "profit", width: 16 },
  ];
  styleHeaderRow(wsSectors.getRow(1));
  sectors.forEach((sec) => {
    wsSectors.addRow({
      name: sec.categoryName,
      tickets: sec.salesCount,
      units: sec.unitsSold,
      rev: sec.revenue,
      pct: sec.sharePct,
      profit: sec.profit ?? 0,
    });
  });

  const wsStock = wb.addWorksheet("Productos_Stock");
  wsStock.columns = [
    { header: "Código Barras", key: "barcode", width: 18 },
    { header: "SKU", key: "sku", width: 14 },
    { header: "Producto", key: "nombre", width: 32 },
    { header: "Rubro", key: "cat", width: 18 },
    { header: "Proveedor", key: "sup", width: 22 },
    { header: "Costo", key: "costo", width: 12 },
    { header: "Precio Venta", key: "precio", width: 14 },
    { header: "Stock", key: "stock", width: 12 },
    { header: "Stock Mín.", key: "min", width: 12 },
  ];
  styleHeaderRow(wsStock.getRow(1));
  products.forEach((p) => {
    wsStock.addRow({
      barcode: p.codigo_barras || "",
      sku: p.sku || "",
      nombre: p.nombre,
      cat: p.categoria_nombre || "Sin rubro",
      sup: p.proveedor_nombre || "Sin proveedor",
      costo: Number(p.costo || 0),
      precio: Number(p.precio || 0),
      stock: Number(p.stock || 0),
      min: Number(p.stock_minimo ?? 4),
    });
  });

  const buffer = await wb.xlsx.writeBuffer();
  const stamp = new Date().toISOString().slice(0, 10);
  downloadBlob(
    new Blob([buffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }),
    `ADREV-POS_Reporte_${stamp}.xlsx`
  );
}

export async function exportFullDatabaseExcel(snapshot) {
  const wb = new ExcelJS.Workbook();
  wb.creator = "adrev.pos";
  wb.created = new Date();

  const wsProds = wb.addWorksheet("Productos");
  wsProds.columns = [
    { header: "ID", key: "id", width: 8 },
    { header: "Nombre", key: "nombre", width: 32 },
    { header: "SKU", key: "sku", width: 14 },
    { header: "Código Barras", key: "codigo_barras", width: 18 },
    { header: "Rubro", key: "categoria_nombre", width: 18 },
    { header: "Proveedor", key: "proveedor_nombre", width: 22 },
    { header: "Unidad", key: "unidad", width: 10 },
    { header: "Pesable", key: "pesable", width: 10 },
    { header: "Costo", key: "costo", width: 12 },
    { header: "Precio Venta", key: "precio", width: 14 },
    { header: "Stock", key: "stock", width: 10 },
    { header: "Stock Mínimo", key: "stock_minimo", width: 12 },
    { header: "Vencimiento", key: "vencimiento", width: 14 },
  ];
  styleHeaderRow(wsProds.getRow(1));
  (snapshot.products || []).forEach((p) => {
    wsProds.addRow({
      ...p,
      pesable: p.pesable ? "SI" : "NO",
    });
  });

  const wsCats = wb.addWorksheet("Categorias");
  wsCats.columns = [
    { header: "ID", key: "id", width: 8 },
    { header: "Nombre", key: "nombre", width: 28 },
  ];
  styleHeaderRow(wsCats.getRow(1));
  (snapshot.categories || []).forEach((c) => wsCats.addRow(c));

  const wsSup = wb.addWorksheet("Proveedores");
  wsSup.columns = [
    { header: "ID", key: "id", width: 8 },
    { header: "Empresa", key: "nombre", width: 28 },
    { header: "Corredor / Vendedor", key: "contacto", width: 22 },
    { header: "WhatsApp / Teléfono", key: "whatsapp", width: 20 },
    { header: "Email", key: "email", width: 26 },
    { header: "CUIT", key: "cuit", width: 16 },
    { header: "Notas", key: "notas", width: 32 },
  ];
  styleHeaderRow(wsSup.getRow(1));
  (snapshot.suppliers || []).forEach((s) => wsSup.addRow(s));

  const wsCust = wb.addWorksheet("Clientes");
  wsCust.columns = [
    { header: "ID", key: "id", width: 8 },
    { header: "Nombre", key: "nombre", width: 28 },
    { header: "Teléfono", key: "telefono", width: 18 },
    { header: "Email", key: "email", width: 24 },
    { header: "CUIT/DNI", key: "documento", width: 16 },
    { header: "Límite Fiado", key: "limite_credito", width: 14 },
    { header: "Saldo Actual", key: "saldo_actual", width: 14 },
  ];
  styleHeaderRow(wsCust.getRow(1));
  (snapshot.customers || []).forEach((c) => wsCust.addRow(c));

  const wsSales = wb.addWorksheet("Ventas");
  wsSales.columns = [
    { header: "Fecha", key: "fecha", width: 20 },
    { header: "Comprobante", key: "comprobante_num", width: 14 },
    { header: "Producto", key: "producto_nombre", width: 30 },
    { header: "Cantidad", key: "cantidad", width: 12 },
    { header: "Precio Unit.", key: "precio_unitario", width: 14 },
    { header: "Total", key: "total", width: 14 },
    { header: "Cajero", key: "cajero", width: 16 },
  ];
  styleHeaderRow(wsSales.getRow(1));
  (snapshot.sales || []).forEach((s) => wsSales.addRow(s));

  const wsShifts = wb.addWorksheet("Turnos_Caja");
  wsShifts.columns = [
    { header: "ID", key: "id", width: 8 },
    { header: "Estado", key: "estado", width: 12 },
    { header: "Abrió", key: "abierto_por", width: 16 },
    { header: "Apertura", key: "abierto_en", width: 20 },
    { header: "Fondo Inicial", key: "fondo_inicial", width: 14 },
    { header: "Cierre", key: "cerrado_en", width: 20 },
    { header: "Declarado", key: "efectivo_declarado", width: 14 },
    { header: "Teórico", key: "efectivo_teorico", width: 14 },
    { header: "Diferencia", key: "diferencia", width: 14 },
  ];
  styleHeaderRow(wsShifts.getRow(1));
  (snapshot.shifts || []).forEach((sh) => wsShifts.addRow(sh));

  const buffer = await wb.xlsx.writeBuffer();
  const stamp = new Date().toISOString().slice(0, 10);
  downloadBlob(
    new Blob([buffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }),
    `ADREV-POS_BaseCompleta_${stamp}.xlsx`
  );
}

/**
 * Formato de intercambio compatible con adrev.on (soporte puede importar/migrar entre ambos sistemas).
 */
export function buildAdrevExchangeJson(snapshot) {
  return {
    schemaVersion: "adrev-exchange-v1",
    source: "adrev-pos",
    exportedAt: new Date().toISOString(),
    company: {
      name: snapshot.settings?.nombre_comercio || "ADREV-POS",
      currency: snapshot.settings?.moneda || "ARS",
      address: snapshot.settings?.direccion || "",
      taxId: snapshot.settings?.cuit || "",
    },
    categories: (snapshot.categories || []).map((c) => ({
      name: c.nombre,
    })),
    suppliers: (snapshot.suppliers || []).map((s) => ({
      name: s.nombre,
      contact_name: s.contacto || null,
      phone: s.whatsapp || null,
      email: s.email || null,
      tax_id: s.cuit || null,
      notes: s.notas || null,
    })),
    products: (snapshot.products || []).map((p) => ({
      sku: p.sku || null,
      barcode: p.codigo_barras || null,
      name: p.nombre,
      category_name: p.categoria_nombre || null,
      supplier_name: p.proveedor_nombre || null,
      unit_type: p.unidad || "unit",
      is_weighable: Boolean(p.pesable),
      cost_price: Number(p.costo || 0),
      sale_price: Number(p.precio || 0),
      stock_qty: Number(p.stock || 0),
      min_stock_qty: Number(p.stock_minimo ?? 4),
      expiration_date: p.vencimiento || null,
    })),
    customers: (snapshot.customers || []).map((c) => ({
      name: c.nombre,
      phone: c.telefono || null,
      email: c.email || null,
      tax_id: c.documento || null,
      credit_limit: Number(c.limite_credito || 0),
      current_balance: Number(c.saldo_actual || 0),
      notes: c.notas || null,
    })),
    sales: (snapshot.sales || []).slice(0, 2000).map((s) => ({
      receipt_number: s.comprobante_num || null,
      product_name: s.producto_nombre,
      barcode: s.codigo_barras || null,
      qty: Number(s.cantidad || 0),
      unit_price: Number(s.precio_unitario || 0),
      unit_cost: Number(s.costo_unitario || 0),
      line_total: Number(s.total || 0),
      cashier: s.cajero || null,
      created_at: s.fecha,
    })),
  };
}

export function downloadAdrevExchangeJson(snapshot) {
  const payload = buildAdrevExchangeJson(snapshot);
  const stamp = new Date().toISOString().slice(0, 10);
  downloadBlob(
    new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" }),
    `adrev-exchange-v1_${stamp}.json`
  );
}
