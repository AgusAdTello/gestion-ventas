# ADREV-POS (POS Escritorio Offline) — Reglas del Proyecto

## Propósito
Sistema de punto de venta y gestión comercial **100% offline para PC**, empaquetado con **Tauri v2**, visualmente unificado con **adrev.on** (`adrev■pos`). Opera con licencia independiente de `adrev.on`.

## Stack y estructura actual
- **Desktop / Backend local**: Tauri v2 (`src-tauri/src/lib.rs`, `src-tauri/tauri.conf.json`, `capabilities/default.json` con `sql` + `opener:default`).
- **Frontend**: Vite 8 + React 19 + `react-router-dom` v7 (`HashRouter`) + Tailwind CSS v4 + `lucide-react`.
- **Reportes y gráficos**: `recharts`, `exceljs`, `jspdf` v4 + `jspdf-autotable` v5 (usar siempre `autoTable(doc, ...)`).
- **Base local (`src/db.js`)**: `sqlite:mis_sabores.db` (migraciones no destructivas con `CREATE TABLE IF NOT EXISTS` / `ALTER TABLE` protegido, contraseñas con `SHA-256` y upgrade transparente desde texto plano).
- **Repositorio dual (`src/lib/posDb.js`)**: usa SQLite parametrizado dentro de Tauri y un store demo en `localStorage` (`adrev_pos_preview_v1`) solo cuando corre fuera de Tauri (`vite dev` en navegador).
- **Interoperabilidad**: exportación/importación JSON `adrev-exchange-v1` (campos compatibles con `adrev.on`) y exportación multi-hoja Excel `.xlsx`.
- **Pedidos por WhatsApp**: productos etiquetados por `proveedor_id` para armar pedidos automáticos de faltantes y abrir el chat directo `https://wa.me/...` del corredor vía `tauri-plugin-opener`.
- **Apariencia offline**: 5 fondos locales en `public/wallpapers/`, extracción de colorimetría con Canvas y variables CSS idénticas a `adrev.on`.

## Verificación
1. `npm.cmd run build` (0 errores).
2. `cargo check` dentro de `src-tauri` (0 errores).
3. Probar visualmente a `1366×768` (Login, POS + ticket PDF, Inventario, Proveedores/WhatsApp, Estadísticas por Rubro, Configuración/Exportación).
