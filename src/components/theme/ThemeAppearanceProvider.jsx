import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import {
  DEFAULT_APPEARANCE,
  computeAppearanceCssVars,
  normalizeAppearance,
} from "../../lib/appearance";
import { getSettings, saveSettings } from "../../lib/posDb";

const ThemeAppearanceContext = createContext(null);

export function ThemeAppearanceProvider({ children }) {
  const [theme, setThemeState] = useState("dark");
  const [savedAppearance, setSavedAppearance] = useState(DEFAULT_APPEARANCE);
  const [appearance, setAppearance] = useState(DEFAULT_APPEARANCE);
  const [storeInfo, setStoreInfo] = useState({
    nombre_comercio: "Mi Comercio",
    direccion: "",
    cuit: "",
    moneda: "ARS",
    pie_ticket: "¡Gracias por su compra!",
    logo_base64: "",
  });
  const [panelOpen, setPanelOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState(null);

  const reloadSettings = useCallback(async () => {
    try {
      const s = await getSettings();
      const normalized = normalizeAppearance(s.appearance);
      const nextTheme = s.tema === "light" ? "light" : "dark";
      setThemeState(nextTheme);
      setSavedAppearance(normalized);
      setAppearance(normalized);
      setStoreInfo({
        nombre_comercio: s.nombre_comercio || "Mi Comercio",
        direccion: s.direccion || "",
        cuit: s.cuit || "",
        moneda: s.moneda === "USD" ? "USD" : "ARS",
        pie_ticket: s.pie_ticket || "¡Gracias por su compra!",
        logo_base64: s.logo_base64 || "",
      });
    } catch (err) {
      console.error("No se pudieron cargar las preferencias:", err);
    }
  }, []);

  useEffect(() => {
    reloadSettings();
  }, [reloadSettings]);

  // Apply theme class + dynamic appearance CSS variables to :root
  useEffect(() => {
    const root = document.documentElement;
    if (theme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    const vars = computeAppearanceCssVars(appearance, theme);
    Object.entries(vars).forEach(([key, val]) => {
      root.style.setProperty(key, val);
    });
  }, [theme, appearance]);

  const setTheme = useCallback(async (nextTheme) => {
    setThemeState(nextTheme);
    setAppearance((prev) => ({ ...prev, defaultTheme: nextTheme }));
    try {
      await saveSettings({ tema: nextTheme });
    } catch {
      // Non-fatal
    }
  }, []);

  const updateDraft = useCallback((patch) => {
    setSaveMessage(null);
    setAppearance((prev) => ({ ...prev, ...patch }));
  }, []);

  const resetDraft = useCallback(() => {
    setSaveMessage(null);
    setAppearance(savedAppearance);
    setThemeState(savedAppearance.defaultTheme || "dark");
  }, [savedAppearance]);

  const saveAppearance = useCallback(async () => {
    setSaving(true);
    setSaveMessage(null);
    try {
      await saveSettings({
        tema: theme,
        appearance: { ...appearance, defaultTheme: theme },
      });
      setSavedAppearance({ ...appearance, defaultTheme: theme });
      setSaveMessage({ type: "success", text: "Apariencia guardada en la base local." });
    } catch {
      setSaveMessage({ type: "error", text: "No se pudo guardar la apariencia." });
    } finally {
      setSaving(false);
    }
  }, [appearance, theme]);

  const hasUnsavedChanges =
    JSON.stringify(appearance) !== JSON.stringify(savedAppearance);

  return (
    <ThemeAppearanceContext.Provider
      value={{
        theme,
        setTheme,
        appearance,
        storeInfo,
        reloadSettings,
        panelOpen,
        openPanel: () => setPanelOpen(true),
        closePanel: () => setPanelOpen(false),
        updateDraft,
        resetDraft,
        saveAppearance,
        saving,
        saveMessage,
        hasUnsavedChanges,
      }}
    >
      {children}
    </ThemeAppearanceContext.Provider>
  );
}

export function useThemeAppearance() {
  const ctx = useContext(ThemeAppearanceContext);
  if (!ctx) throw new Error("useThemeAppearance debe usarse dentro de ThemeAppearanceProvider");
  return ctx;
}
