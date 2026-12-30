function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function rgbToHex(r, g, b) {
  const toHex = (n) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, "0");
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function hexToRgb(hex) {
  const clean = String(hex || "").replace("#", "");
  if (clean.length !== 6) return [224, 49, 22];
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return [
    Number.isFinite(r) ? r : 224,
    Number.isFinite(g) ? g : 49,
    Number.isFinite(b) ? b : 22,
  ];
}

function rgbToHsl(r, g, b) {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
  else if (max === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;
  return [h / 6, s, l];
}

function hslToRgb(h, s, l) {
  if (s === 0) {
    const v = Math.round(l * 255);
    return [v, v, v];
  }
  const hue2rgb = (p, q, tInput) => {
    let t = tInput;
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return [
    Math.round(hue2rgb(p, q, h + 1 / 3) * 255),
    Math.round(hue2rgb(p, q, h) * 255),
    Math.round(hue2rgb(p, q, h - 1 / 3) * 255),
  ];
}

export function getRelativeLuminance(hex) {
  const [r, g, b] = hexToRgb(hex).map((channel) => {
    const c = channel / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function getContrastText(hex) {
  const lumBg = getRelativeLuminance(hex);
  const lumDark = getRelativeLuminance("#09110c");
  const lumLight = 1;
  const contrastDark = (Math.max(lumBg, lumDark) + 0.05) / (Math.min(lumBg, lumDark) + 0.05);
  const contrastLight = (Math.max(lumBg, lumLight) + 0.05) / (Math.min(lumBg, lumLight) + 0.05);
  return contrastDark >= contrastLight ? "#09110c" : "#ffffff";
}

export async function extractPaletteFromImage(imageSource) {
  const img = await new Promise((resolve, reject) => {
    const el = new Image();
    el.crossOrigin = "anonymous";
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("No se pudo cargar la imagen."));
    el.src = imageSource;
  });

  const sampleSize = 64;
  const canvas = document.createElement("canvas");
  canvas.width = sampleSize;
  canvas.height = sampleSize;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D no disponible.");

  ctx.drawImage(img, 0, 0, sampleSize, sampleSize);
  const { data } = ctx.getImageData(0, 0, sampleSize, sampleSize);

  const buckets = new Map();
  let totalR = 0;
  let totalG = 0;
  let totalB = 0;
  let totalCount = 0;

  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 180) continue;
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    totalR += r;
    totalG += g;
    totalB += b;
    totalCount += 1;

    const key = `${r >> 4}-${g >> 4}-${b >> 4}`;
    const existing = buckets.get(key);
    if (existing) {
      existing.count += 1;
      existing.rSum += r;
      existing.gSum += g;
      existing.bSum += b;
    } else {
      buckets.set(key, { count: 1, rSum: r, gSum: g, bSum: b });
    }
  }

  const avgR = totalCount > 0 ? totalR / totalCount : 14;
  const avgG = totalCount > 0 ? totalG / totalCount : 24;
  const avgB = totalCount > 0 ? totalB / totalCount : 18;
  const [domH, domS] = rgbToHsl(avgR, avgG, avgB);

  const [darkR, darkG, darkB] = hslToRgb(domH, clamp(domS, 0.14, 0.34), 0.085);
  const [lightR, lightG, lightB] = hslToRgb(domH, clamp(domS, 0.06, 0.16), 0.965);

  let bestHue = domH;
  let bestSat = clamp(domS, 0.5, 0.85);
  let bestScore = -1;

  for (const bucket of buckets.values()) {
    const r = bucket.rSum / bucket.count;
    const g = bucket.gSum / bucket.count;
    const b = bucket.bSum / bucket.count;
    const [h, s, l] = rgbToHsl(r, g, b);
    if (l < 0.12 || l > 0.88 || s < 0.16) continue;
    const score = s * Math.sqrt(bucket.count) * (1 - Math.abs(l - 0.52));
    if (score > bestScore) {
      bestScore = score;
      bestHue = h;
      bestSat = s;
    }
  }

  if (bestScore < 0) {
    bestHue = 0.42;
    bestSat = 0.72;
  }

  const [accDarkR, accDarkG, accDarkB] = hslToRgb(bestHue, clamp(bestSat, 0.72, 0.92), 0.62);
  const [accLightR, accLightG, accLightB] = hslToRgb(bestHue, clamp(bestSat, 0.65, 0.9), 0.33);
  const accentDark = rgbToHex(accDarkR, accDarkG, accDarkB);
  const accentLight = rgbToHex(accLightR, accLightG, accLightB);

  return {
    glassTintDark: `${darkR} ${darkG} ${darkB}`,
    glassTintLight: `${lightR} ${lightG} ${lightB}`,
    accentDark,
    accentLight,
    textOnAccentDark: getContrastText(accentDark),
    textOnAccentLight: getContrastText(accentLight),
  };
}

/**
 * Redimensiona y comprime una imagen local a JPEG base64 para guardarla en SQLite 100% offline.
 */
export async function compressImageToDataUrl(file, maxWidth = 1440, quality = 0.78) {
  const dataUrl = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("No se pudo leer el archivo."));
    reader.readAsDataURL(file);
  });

  const img = await new Promise((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("Imagen inválida."));
    el.src = dataUrl;
  });

  const scale = Math.min(1, maxWidth / Math.max(1, img.width));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.width * scale);
  canvas.height = Math.round(img.height * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) return dataUrl;
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", quality);
}
