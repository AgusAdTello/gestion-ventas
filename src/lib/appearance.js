import { getContrastText } from "./colorExtractor";

export const PRESET_WALLPAPERS = [
  {
    id: "forest-canopy",
    name: "Bosque Silvae",
    subtitle: "Verde profundo · Lima vibrante",
    url: "/wallpapers/forest-canopy.jpg",
    recommendedTheme: "dark",
    palette: {
      glassTintDark: "13 21 16",
      glassTintLight: "245 248 246",
      accentDark: "#b6f23a",
      accentLight: "#006239",
      textOnAccentDark: "#09110c",
      textOnAccentLight: "#ffffff",
    },
  },
  {
    id: "pinea-frost",
    name: "Pinea Nórdico",
    subtitle: "Pino invernal · Azul glaciar",
    url: "/wallpapers/pinea-frost.jpg",
    recommendedTheme: "dark",
    palette: {
      glassTintDark: "13 19 26",
      glassTintLight: "245 247 250",
      accentDark: "#7dd3fc",
      accentLight: "#0369a1",
      textOnAccentDark: "#09110c",
      textOnAccentLight: "#ffffff",
    },
  },
  {
    id: "helion-dusk",
    name: "Helion Ámbar",
    subtitle: "Dunas cálidas · Ámbar solar",
    url: "/wallpapers/helion-dusk.jpg",
    recommendedTheme: "dark",
    palette: {
      glassTintDark: "24 17 13",
      glassTintLight: "250 246 242",
      accentDark: "#fbbf24",
      accentLight: "#b45309",
      textOnAccentDark: "#09110c",
      textOnAccentLight: "#ffffff",
    },
  },
  {
    id: "obsidian-arch",
    name: "Basalto Studio",
    subtitle: "Arquitectura oscura · Esmeralda",
    url: "/wallpapers/obsidian-arch.jpg",
    recommendedTheme: "dark",
    palette: {
      glassTintDark: "17 18 20",
      glassTintLight: "247 247 248",
      accentDark: "#34d399",
      accentLight: "#006239",
      textOnAccentDark: "#09110c",
      textOnAccentLight: "#ffffff",
    },
  },
  {
    id: "vertice-linen",
    name: "Cumbres Claras",
    subtitle: "Luz alpina · Claro editorial",
    url: "/wallpapers/vertice-linen.jpg",
    recommendedTheme: "light",
    palette: {
      glassTintDark: "18 22 24",
      glassTintLight: "249 250 251",
      accentDark: "#93c5fd",
      accentLight: "#e03116",
      textOnAccentDark: "#09110c",
      textOnAccentLight: "#ffffff",
    },
  },
];

export const DEFAULT_APPEARANCE = {
  backgroundMode: "image",
  wallpaperId: "forest-canopy",
  wallpaperUrl: "/wallpapers/forest-canopy.jpg",
  adaptiveColors: true,
  manualAccentColor: "#e03116",
  glassOpacity: 0.72,
  glassBlur: 20,
  overlayOpacity: 0.5,
  defaultTheme: "dark",
  extractedPalette: PRESET_WALLPAPERS[0].palette,
};

export function normalizeAppearance(raw) {
  if (!raw || typeof raw !== "object") return { ...DEFAULT_APPEARANCE };
  return {
    ...DEFAULT_APPEARANCE,
    ...raw,
    extractedPalette: {
      ...DEFAULT_APPEARANCE.extractedPalette,
      ...(raw.extractedPalette || {}),
    },
  };
}

export function computeAppearanceCssVars(appearance, theme) {
  const isDark = theme === "dark";
  const isImageMode =
    appearance.backgroundMode === "image" && Boolean(appearance.wallpaperUrl);

  const neutralTint = isDark ? "12 18 14" : "255 255 255";
  const glassTint = isImageMode
    ? appearance.adaptiveColors
      ? isDark
        ? appearance.extractedPalette.glassTintDark
        : appearance.extractedPalette.glassTintLight
      : neutralTint
    : isDark
      ? "18 26 20"
      : "255 255 255";

  const glassOpacity = isImageMode ? String(appearance.glassOpacity) : "0.96";
  const glassBlur = isImageMode ? `${appearance.glassBlur}px` : "0px";
  const overlayOpacity = isImageMode ? String(appearance.overlayOpacity) : "0";

  let accent = appearance.manualAccentColor || "#e03116";
  let textOnAccent = getContrastText(accent);

  if (isImageMode && appearance.adaptiveColors) {
    accent = isDark
      ? appearance.extractedPalette.accentDark
      : appearance.extractedPalette.accentLight;
    textOnAccent = isDark
      ? appearance.extractedPalette.textOnAccentDark
      : appearance.extractedPalette.textOnAccentLight;
  }

  return {
    "--glass-tint": glassTint,
    "--glass-opacity": glassOpacity,
    "--glass-blur": glassBlur,
    "--bg-overlay-opacity": overlayOpacity,
    "--brand-accent": accent,
    "--brand-accent-soft": `color-mix(in srgb, ${accent} ${isDark ? "18%" : "14%"}, transparent)`,
    "--text-on-accent": textOnAccent,
    "--brand-primary": accent,
    "--brand-primary-hover": `color-mix(in srgb, ${accent} 86%, ${isDark ? "white" : "black"})`,
    "--brand-primary-foreground": textOnAccent,
  };
}
