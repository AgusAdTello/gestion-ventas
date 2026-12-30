import React, { useEffect, useState } from "react";
import { AlertCircle, ArrowRight, Clock, HardDrive, Lock } from "lucide-react";
import { AdrevLogo } from "../components/brand/AdrevLogo";
import { Button, Input } from "../components/ui/Primitives";
import { useThemeAppearance } from "../components/theme/ThemeAppearanceProvider";
import { authenticateUser, listUsers } from "../lib/posDb";
import { isTauriRuntime } from "../lib/external";

const MAX_ATTEMPTS = 5;
const COOLDOWN_SEC = 30;

export default function LoginPage({ onLogin }) {
  const { appearance, theme } = useThemeAppearance();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [attempts, setAttempts] = useState(0);
  const [cooldown, setCooldown] = useState(0);
  const [hasOtherUsers, setHasOtherUsers] = useState(true);

  useEffect(() => {
    listUsers()
      .then((u) => setHasOtherUsers(u.length > 0))
      .catch(() => setHasOtherUsers(true));
  }, []);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = window.setInterval(() => {
      setCooldown((c) => (c <= 1 ? 0 : c - 1));
    }, 1000);
    return () => window.clearInterval(t);
  }, [cooldown]);

  async function handleSubmit(e) {
    e.preventDefault();
    if (cooldown > 0) return;
    setError("");
    setLoading(true);
    try {
      const user = await authenticateUser(username, password);
      if (!user) {
        const nextAttempts = attempts + 1;
        setAttempts(nextAttempts);
        if (nextAttempts >= MAX_ATTEMPTS) {
          setCooldown(COOLDOWN_SEC);
          setAttempts(0);
          setError(`Demasiados intentos fallidos. Aguardá ${COOLDOWN_SEC} segundos.`);
        } else {
          setError("Usuario o contraseña incorrectos.");
        }
        return;
      }
      setAttempts(0);
      onLogin(user);
    } catch (err) {
      console.error(err);
      setError("No se pudo validar el acceso contra la base local.");
    } finally {
      setLoading(false);
    }
  }

  const showBg =
    appearance.backgroundMode === "image" && Boolean(appearance.wallpaperUrl);

  return (
    <div className="relative flex min-h-screen items-center justify-center p-6 text-foreground">
      {showBg ? (
        <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
          <img
            src={appearance.wallpaperUrl}
            alt=""
            className="h-full w-full scale-[1.01] object-cover"
          />
          <div
            className="absolute inset-0"
            style={{
              backgroundColor:
                theme === "dark"
                  ? "rgba(8, 12, 10, 0.62)"
                  : "rgba(244, 246, 245, 0.68)",
            }}
          />
        </div>
      ) : (
        <div className="pointer-events-none fixed inset-0 -z-10 bg-background" />
      )}

      <div className="w-full max-w-md glass-surface rounded-[28px] p-7 sm:p-9 space-y-6">
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <AdrevLogo variant="pos" className="h-7 w-auto text-foreground" />
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background/60 px-2.5 py-1 font-mono text-[10px] font-semibold text-muted-foreground">
              <HardDrive className="h-3 w-3 text-brand-accent" />
              {isTauriRuntime() ? "OFFLINE" : "PREVIEW"}
            </span>
          </div>
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-brand-accent-soft px-2.5 py-0.5 text-[11px] font-semibold text-brand-accent">
              <Lock className="h-3 w-3" />
              Acceso al punto de venta
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              Ingresar a adrev.pos
            </h1>
            <p className="text-xs text-muted-foreground">
              Iniciá sesión con tu usuario de mostrador o administración.
            </p>
          </div>
        </div>

        {cooldown > 0 ? (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-500/40 bg-amber-500/12 px-3.5 py-3 text-xs text-amber-500 dark:text-amber-300">
            <span className="inline-flex items-center gap-2 font-semibold">
              <Clock className="h-4 w-4" />
              Espera de seguridad activa
            </span>
            <span className="font-mono font-bold tabular-nums">{cooldown}s</span>
          </div>
        ) : error ? (
          <div className="flex items-start gap-2 rounded-xl border border-red-500/40 bg-red-500/12 px-3.5 py-2.5 text-xs text-red-500 dark:text-red-300">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Usuario"
            name="username"
            autoComplete="username"
            autoFocus
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="Ej: admin"
            required
          />
          <Input
            label="Contraseña"
            name="password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            required
          />

          <Button
            type="submit"
            size="lg"
            className="w-full"
            disabled={loading || cooldown > 0}
          >
            {loading ? "Verificando..." : "Iniciar sesión"}
            <ArrowRight className="h-4 w-4" />
          </Button>
        </form>

        {!hasOtherUsers ? (
          <p className="rounded-xl border border-border bg-background/50 px-3 py-2 text-center font-mono text-[11px] text-muted-foreground">
            Instalación inicial · usuario: <strong className="text-foreground">admin</strong>
          </p>
        ) : null}
      </div>
    </div>
  );
}
