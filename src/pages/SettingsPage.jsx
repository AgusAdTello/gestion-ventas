import React, { useEffect, useRef, useState } from "react";
import {
  Database,
  Download,
  FileSpreadsheet,
  Save,
  Sparkles,
  Store,
  Upload,
} from "lucide-react";
import { Badge, Button, Card, CardHeader, CardTitle, Input } from "../components/ui/Primitives";
import { AppearanceStudio } from "../components/settings/AppearanceStudio";
import { useThemeAppearance } from "../components/theme/ThemeAppearanceProvider";
import {
  exportSnapshot,
  importAdrevExchangeJson,
  saveSettings,
} from "../lib/posDb";
import {
  downloadAdrevExchangeJson,
  exportFullDatabaseExcel,
} from "../lib/exportImport";
import { compressImageToDataUrl } from "../lib/colorExtractor";
import { testGeminiConnection } from "../lib/geminiClient";

export default function SettingsPage({ user, onDataChanged }) {
  const { storeInfo, reloadSettings } = useThemeAppearance();
  const [form, setForm] = useState(storeInfo);
  const [toast, setToast] = useState(null);
  const [busy, setBusy] = useState(false);
  const [testingAi, setTestingAi] = useState(false);
  const importRef = useRef(null);

  useEffect(() => {
    setForm(storeInfo);
  }, [storeInfo]);

  async function handleSaveGeminiKey(e) {
    e.preventDefault();
    await saveSettings({ gemini_api_key: String(form.gemini_api_key || "").trim() });
    await reloadSettings();
    setToast({ type: "success", text: "API Key de Gemini guardada localmente en este equipo." });
  }

  async function handleTestGemini() {
    setTestingAi(true);
    try {
      await testGeminiConnection(form.gemini_api_key);
      setToast({ type: "success", text: "Conexión exitosa con Gemini 2.5 Flash." });
    } catch (err) {
      setToast({ type: "error", text: err.message || "No se pudo validar la API Key." });
    } finally {
      setTestingAi(false);
    }
  }

  async function handleSaveStore(e) {
    e.preventDefault();
    await saveSettings(form);
    await reloadSettings();
    setToast({ type: "success", text: "Datos del comercio guardados." });
  }

  async function handleLogoChange(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const dataUrl = await compressImageToDataUrl(file, 320, 0.86);
    setForm((prev) => ({ ...prev, logo_base64: dataUrl }));
  }

  async function handleExportExcel() {
    setBusy(true);
    try {
      const snap = await exportSnapshot();
      await exportFullDatabaseExcel(snap);
      setToast({ type: "success", text: "Excel completo exportado correctamente." });
    } finally {
      setBusy(false);
    }
  }

  async function handleExportJson() {
    setBusy(true);
    try {
      const snap = await exportSnapshot();
      downloadAdrevExchangeJson(snap);
      setToast({ type: "success", text: "Respaldo compatible con adrev.on exportado (adrev-exchange-v1.json)." });
    } finally {
      setBusy(false);
    }
  }

  async function handleImportJson(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setBusy(true);
    try {
      const text = await file.text();
      const json = JSON.parse(text);
      const res = await importAdrevExchangeJson(json, user);
      setToast({
        type: "success",
        text: `Importación lista: ${res.prodsImported} productos, ${res.supsCreated} proveedores y ${res.custImported} clientes nuevos.`,
      });
      onDataChanged?.();
    } catch (err) {
      setToast({ type: "error", text: err.message || "Archivo JSON inválido." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Configuración, Apariencia y Respaldo
        </h1>
        <p className="text-xs text-muted-foreground">
          Datos del ticket, estética visual idéntica a adrev.on y exportación compatible para migrar datos.
        </p>
      </div>

      {toast ? (
        <div
          className={`rounded-xl border px-4 py-2.5 text-xs font-semibold ${
            toast.type === "error"
              ? "border-red-500/40 bg-red-500/12 text-red-400"
              : "border-emerald-500/40 bg-emerald-500/12 text-emerald-500 dark:text-emerald-300"
          }`}
        >
          {toast.text}
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-6 space-y-4">
          <CardHeader className="mb-0">
            <CardTitle className="flex items-center gap-2">
              <Store className="h-4 w-4 text-brand-accent" />
              Datos del comercio (tickets y PDF)
            </CardTitle>
          </CardHeader>
          <form onSubmit={handleSaveStore} className="space-y-3.5">
            <Input
              label="Nombre del comercio *"
              value={form.nombre_comercio}
              onChange={(e) => setForm({ ...form, nombre_comercio: e.target.value })}
              required
            />
            <div className="grid grid-cols-2 gap-3">
              <Input
                label="CUIT"
                value={form.cuit}
                onChange={(e) => setForm({ ...form, cuit: e.target.value })}
                className="font-mono"
              />
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold">Moneda</label>
                <select
                  value={form.moneda}
                  onChange={(e) => setForm({ ...form, moneda: e.target.value })}
                  className="h-10 w-full rounded-xl border border-border bg-background/70 px-3 text-sm"
                >
                  <option value="ARS">Pesos (ARS)</option>
                  <option value="USD">Dólares (USD)</option>
                </select>
              </div>
            </div>
            <Input
              label="Dirección"
              value={form.direccion}
              onChange={(e) => setForm({ ...form, direccion: e.target.value })}
            />
            <Input
              label="Mensaje al pie del ticket"
              value={form.pie_ticket}
              onChange={(e) => setForm({ ...form, pie_ticket: e.target.value })}
            />
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold">Logo para comprobantes PDF / térmicos</label>
              <div className="flex items-center gap-3">
                {form.logo_base64 ? (
                  <img
                    src={form.logo_base64}
                    alt="Logo"
                    className="h-12 w-12 rounded-xl border border-border bg-white object-contain p-1"
                  />
                ) : null}
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleLogoChange}
                  className="text-xs text-muted-foreground"
                />
              </div>
            </div>
            <Button type="submit">
              <Save className="h-4 w-4" />
              Guardar datos
            </Button>
          </form>
        </Card>

        <Card className="lg:col-span-6 space-y-4">
          <CardHeader className="mb-0">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Database className="h-4 w-4 text-brand-accent" />
                Exportación y compatibilidad con adrev.on
              </CardTitle>
              <p className="mt-1 text-xs text-muted-foreground">
                Exportá toda tu operación a Excel o generá un archivo JSON estándar (<code className="font-mono">adrev-exchange-v1</code>) para migrar entre <strong>adrev.pos</strong> y <strong>adrev.on</strong>.
              </p>
            </div>
            <Badge tone="accent">v1</Badge>
          </CardHeader>

          <div className="space-y-2.5">
            <Button
              variant="secondary"
              className="w-full justify-start"
              disabled={busy}
              onClick={handleExportExcel}
            >
              <FileSpreadsheet className="h-4 w-4 text-emerald-500" />
              Exportar base completa a Excel (.xlsx)
            </Button>

            <Button
              variant="outline"
              className="w-full justify-start"
              disabled={busy}
              onClick={handleExportJson}
            >
              <Download className="h-4 w-4 text-brand-accent" />
              Exportar respaldo compatible con adrev.on (.json)
            </Button>

            <input
              ref={importRef}
              type="file"
              accept="application/json,.json"
              onChange={handleImportJson}
              className="hidden"
            />
            <Button
              variant="outline"
              className="w-full justify-start"
              disabled={busy}
              onClick={() => importRef.current?.click()}
            >
              <Upload className="h-4 w-4 text-brand-accent" />
              Importar catálogo / respaldo (adrev-exchange-v1.json)
            </Button>
          </div>

          <p className="rounded-xl border border-border bg-background/50 p-3 text-[11px] leading-relaxed text-muted-foreground">
            Cada producto, rubro, proveedor (con WhatsApp), cliente y precio se guarda con nombres de campo equivalentes a <strong>adrev.on</strong>. Las licencias de ambos sistemas son independientes.
          </p>
        </Card>
      </div>

      <Card className="space-y-4">
        <CardHeader className="mb-0">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-brand-accent" />
              Gemini IA (Lectura de Facturas y Asistente Comercial)
            </CardTitle>
            <p className="mt-1 text-xs text-muted-foreground">
              Opcional: cargá tu propia clave de Google AI Studio para leer facturas desde foto y conversar con el asistente cuando tengas internet. Sin clave o sin conexión, el sistema sigue archivando facturas en tu carpeta local y mostrando resúmenes offline.
            </p>
          </div>
          <Badge tone={form.gemini_api_key ? "success" : "neutral"}>
            {form.gemini_api_key ? "Configurada" : "Offline"}
          </Badge>
        </CardHeader>
        <form onSubmit={handleSaveGeminiKey} className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1">
            <Input
              label="API Key de Gemini (guardada solo en SQLite local)"
              type="password"
              value={form.gemini_api_key || ""}
              onChange={(e) => setForm({ ...form, gemini_api_key: e.target.value })}
              placeholder="AIza..."
              className="font-mono"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={testingAi || !form.gemini_api_key}
              onClick={handleTestGemini}
            >
              {testingAi ? "Probando..." : "Probar conexión Gemini"}
            </Button>
            <Button type="submit">
              <Save className="h-4 w-4" />
              Guardar clave
            </Button>
          </div>
        </form>
      </Card>

      <Card className="space-y-4">
        <CardHeader className="mb-0">
          <CardTitle>Apariencia, Fondos y Glassmorphism</CardTitle>
        </CardHeader>
        <AppearanceStudio mode="full" />
      </Card>
    </div>
  );
}
