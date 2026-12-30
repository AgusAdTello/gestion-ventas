import React, { useRef, useState } from "react";
import {
  Check,
  Image as ImageIcon,
  Layers,
  Moon,
  Palette,
  RotateCcw,
  Save,
  Sparkles,
  Sun,
  Upload,
} from "lucide-react";
import { PRESET_WALLPAPERS } from "../../lib/appearance";
import {
  compressImageToDataUrl,
  extractPaletteFromImage,
} from "../../lib/colorExtractor";
import { useThemeAppearance } from "../theme/ThemeAppearanceProvider";
import { Badge, Button } from "../ui/Primitives";
import { cn } from "../../lib/format";

const MANUAL_SWATCHES = [
  "#e03116",
  "#006239",
  "#0f766e",
  "#1d4ed8",
  "#b45309",
  "#be123c",
  "#334155",
];

export function AppearanceStudio({ mode = "full" }) {
  const {
    theme,
    setTheme,
    appearance,
    updateDraft,
    resetDraft,
    saveAppearance,
    saving,
    saveMessage,
    hasUnsavedChanges,
  } = useThemeAppearance();

  const fileInputRef = useRef(null);
  const [extracting, setExtracting] = useState(false);

  async function handleSelectPreset(preset) {
    setTheme(preset.recommendedTheme);
    updateDraft({
      backgroundMode: "image",
      wallpaperId: preset.id,
      wallpaperUrl: preset.url,
      defaultTheme: preset.recommendedTheme,
      extractedPalette: preset.palette,
    });
    if (appearance.adaptiveColors) {
      setExtracting(true);
      try {
        const extracted = await extractPaletteFromImage(preset.url);
        updateDraft({
          backgroundMode: "image",
          wallpaperId: preset.id,
          wallpaperUrl: preset.url,
          defaultTheme: preset.recommendedTheme,
          extractedPalette: extracted,
        });
      } catch {
        // Fallback to preset palette
      } finally {
        setExtracting(false);
      }
    }
  }

  async function handleUpload(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setExtracting(true);
    try {
      const dataUrl = await compressImageToDataUrl(file, 1440, 0.78);
      const palette = await extractPaletteFromImage(dataUrl);
      updateDraft({
        backgroundMode: "image",
        wallpaperId: "custom",
        wallpaperUrl: dataUrl,
        adaptiveColors: true,
        extractedPalette: palette,
      });
    } catch {
      // Ignore invalid image
    } finally {
      setExtracting(false);
    }
  }

  const activeAccent =
    appearance.adaptiveColors && appearance.backgroundMode === "image"
      ? theme === "dark"
        ? appearance.extractedPalette.accentDark
        : appearance.extractedPalette.accentLight
      : appearance.manualAccentColor;

  return (
    <div className={cn("space-y-4", mode === "compact" && "text-xs")}>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-border bg-background/50 p-3.5 space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Estilo de fondo
          </p>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() =>
                updateDraft({
                  backgroundMode: "image",
                  wallpaperUrl: appearance.wallpaperUrl || PRESET_WALLPAPERS[0].url,
                  wallpaperId: appearance.wallpaperId || PRESET_WALLPAPERS[0].id,
                })
              }
              className={cn(
                "flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold cursor-pointer transition-colors",
                appearance.backgroundMode === "image"
                  ? "border-brand-accent bg-brand-accent text-text-on-accent"
                  : "border-border bg-surface text-foreground hover:bg-surface-elevated"
              )}
            >
              <ImageIcon className="h-3.5 w-3.5" />
              Fotográfico
            </button>
            <button
              type="button"
              onClick={() => updateDraft({ backgroundMode: "solid" })}
              className={cn(
                "flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold cursor-pointer transition-colors",
                appearance.backgroundMode === "solid"
                  ? "border-brand-accent bg-brand-accent text-text-on-accent"
                  : "border-border bg-surface text-foreground hover:bg-surface-elevated"
              )}
            >
              <Layers className="h-3.5 w-3.5" />
              Sólido
            </button>
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-background/50 p-3.5 space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Modo visual
          </p>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => setTheme("dark")}
              className={cn(
                "flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold cursor-pointer transition-colors",
                theme === "dark"
                  ? "border-brand-accent bg-brand-accent text-text-on-accent"
                  : "border-border bg-surface text-foreground hover:bg-surface-elevated"
              )}
            >
              <Moon className="h-3.5 w-3.5" />
              Oscuro
            </button>
            <button
              type="button"
              onClick={() => setTheme("light")}
              className={cn(
                "flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold cursor-pointer transition-colors",
                theme === "light"
                  ? "border-brand-accent bg-brand-accent text-text-on-accent"
                  : "border-border bg-surface text-foreground hover:bg-surface-elevated"
              )}
            >
              <Sun className="h-3.5 w-3.5" />
              Claro
            </button>
          </div>
        </div>
      </div>

      {appearance.backgroundMode === "image" ? (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-foreground">
                Galería offline + Subir imagen local
              </p>
              <p className="text-[11px] text-muted-foreground">
                {extracting
                  ? "Analizando colorimetría..."
                  : "Los fondos viven dentro del equipo (sin internet)."}
              </p>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleUpload}
              className="hidden"
            />
            <Button
              size="sm"
              variant="outline"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload className="h-3.5 w-3.5" />
              Subir foto
            </Button>
          </div>

          <div
            className={cn(
              "grid gap-2.5",
              mode === "compact" ? "grid-cols-2" : "grid-cols-2 sm:grid-cols-3 lg:grid-cols-5"
            )}
          >
            {PRESET_WALLPAPERS.map((preset) => {
              const selected =
                appearance.wallpaperId === preset.id &&
                appearance.backgroundMode === "image";
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleSelectPreset(preset)}
                  className={cn(
                    "relative overflow-hidden rounded-2xl border text-left transition-all cursor-pointer",
                    selected
                      ? "border-brand-accent ring-2 ring-brand-accent/40"
                      : "border-border hover:border-foreground/30"
                  )}
                >
                  <div className="aspect-video w-full overflow-hidden bg-surface-elevated">
                    <img
                      src={preset.url}
                      alt={preset.name}
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2 bg-surface/90 px-2.5 py-1.5">
                    <div className="min-w-0">
                      <p className="truncate text-[11px] font-semibold text-foreground">
                        {preset.name}
                      </p>
                    </div>
                    <span
                      className="h-3 w-3 shrink-0 rounded-full border border-white/25"
                      style={{
                        backgroundColor:
                          preset.recommendedTheme === "dark"
                            ? preset.palette.accentDark
                            : preset.palette.accentLight,
                      }}
                    />
                  </div>
                  {selected ? (
                    <span className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-brand-accent text-text-on-accent">
                      <Check className="h-3 w-3" />
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      <div className="rounded-2xl border border-border bg-background/50 p-3.5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-brand-accent" />
            <div>
              <p className="text-xs font-semibold text-foreground">
                Colorimetría adaptativa automática
              </p>
              <p className="text-[11px] text-muted-foreground">
                Calcula tinte vidrio, acento y contraste WCAG en vivo.
              </p>
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={appearance.adaptiveColors}
            onClick={() =>
              updateDraft({ adaptiveColors: !appearance.adaptiveColors })
            }
            className={cn(
              "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border border-border transition-colors cursor-pointer",
              appearance.adaptiveColors ? "bg-brand-accent" : "bg-surface-elevated"
            )}
          >
            <span
              className={cn(
                "inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform",
                appearance.adaptiveColors ? "translate-x-5.5" : "translate-x-1"
              )}
            />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="neutral">
            <span
              className="h-2.5 w-2.5 rounded-full border border-white/25"
              style={{ backgroundColor: activeAccent }}
            />
            Acento: {activeAccent}
          </Badge>
        </div>

        {!appearance.adaptiveColors || appearance.backgroundMode === "solid" ? (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2.5">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-foreground">
              <Palette className="h-3.5 w-3.5 text-brand-accent" />
              Color manual
            </span>
            <div className="flex items-center gap-1.5">
              {MANUAL_SWATCHES.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => updateDraft({ manualAccentColor: hex })}
                  className={cn(
                    "h-6 w-6 rounded-full border cursor-pointer",
                    appearance.manualAccentColor.toLowerCase() === hex
                      ? "border-white ring-2 ring-brand-accent"
                      : "border-white/25"
                  )}
                  style={{ backgroundColor: hex }}
                />
              ))}
              <input
                type="color"
                value={appearance.manualAccentColor}
                onChange={(e) => updateDraft({ manualAccentColor: e.target.value })}
                className="h-6 w-8 cursor-pointer rounded border border-border bg-transparent p-0"
              />
            </div>
          </div>
        ) : null}
      </div>

      {appearance.backgroundMode === "image" ? (
        <div className="rounded-2xl border border-border bg-background/50 p-3.5 space-y-2.5">
          <p className="text-xs font-semibold text-foreground">
            Transparencia y Legibilidad (Glassmorphism)
          </p>
          <label className="block space-y-1">
            <div className="flex justify-between text-[11px]">
              <span className="text-muted-foreground">Opacidad de paneles</span>
              <span className="font-mono tabular-nums text-foreground">
                {Math.round(appearance.glassOpacity * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0.5}
              max={0.95}
              step={0.01}
              value={appearance.glassOpacity}
              onChange={(e) => updateDraft({ glassOpacity: Number(e.target.value) })}
              className="w-full accent-brand-accent cursor-pointer"
            />
          </label>
          <label className="block space-y-1">
            <div className="flex justify-between text-[11px]">
              <span className="text-muted-foreground">Desenfoque (Blur)</span>
              <span className="font-mono tabular-nums text-foreground">
                {appearance.glassBlur}px
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={28}
              step={1}
              value={appearance.glassBlur}
              onChange={(e) => updateDraft({ glassBlur: Number(e.target.value) })}
              className="w-full accent-brand-accent cursor-pointer"
            />
          </label>
          <label className="block space-y-1">
            <div className="flex justify-between text-[11px]">
              <span className="text-muted-foreground">Contraste del fondo</span>
              <span className="font-mono tabular-nums text-foreground">
                {Math.round(appearance.overlayOpacity * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0.2}
              max={0.85}
              step={0.01}
              value={appearance.overlayOpacity}
              onChange={(e) => updateDraft({ overlayOpacity: Number(e.target.value) })}
              className="w-full accent-brand-accent cursor-pointer"
            />
          </label>
        </div>
      ) : null}

      {saveMessage ? (
        <div
          className={cn(
            "rounded-xl border px-3 py-2 text-xs font-medium",
            saveMessage.type === "error"
              ? "border-red-500/40 bg-red-500/12 text-red-400"
              : "border-emerald-500/40 bg-emerald-500/12 text-emerald-400"
          )}
        >
          {saveMessage.text}
        </div>
      ) : null}

      <div className="flex items-center justify-between gap-2 pt-1">
        <Button
          variant="ghost"
          size="sm"
          disabled={!hasUnsavedChanges || saving}
          onClick={resetDraft}
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Descartar
        </Button>
        <Button size="sm" disabled={saving} onClick={saveAppearance}>
          <Save className="h-3.5 w-3.5" />
          {saving ? "Guardando..." : "Guardar apariencia"}
        </Button>
      </div>
    </div>
  );
}
