import React, { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  ArrowLeftRight,
  BarChart3,
  FileSearch,
  HardDrive,
  LayoutGrid,
  LogOut,
  Menu,
  Moon,
  Package,
  Settings,
  ShoppingCart,
  Sparkles,
  Sun,
  Truck,
  UserCog,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { AdrevLogo } from "../brand/AdrevLogo";
import { useThemeAppearance } from "../theme/ThemeAppearanceProvider";
import { AppearanceStudio } from "../settings/AppearanceStudio";
import { AiAssistantDrawer } from "../ai/AiAssistantDrawer";
import { Badge } from "../ui/Primitives";
import { isTauriRuntime } from "../../lib/external";
import { cn } from "../../lib/format";

const ROLE_LABELS = {
  CREADOR: "Creador",
  ADMINISTRADOR: "Administrador",
  EMPLEADO: "Cajero",
};

export function AppShell({
  user,
  onLogout,
  lowStockCount = 0,
  shiftOpen = false,
  children,
}) {
  const { pathname } = useLocation();
  const { theme, setTheme, appearance, storeInfo, panelOpen, openPanel, closePanel } =
    useThemeAppearance();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);

  const isAdmin = user?.rol === "CREADOR" || user?.rol === "ADMINISTRADOR";
  const isTauri = isTauriRuntime();

  const navItems = [
    { path: "/", label: "Panel", icon: LayoutGrid },
    { path: "/pos", label: "Punto de Venta", icon: ShoppingCart },
    { path: "/inventario", label: "Inventario", icon: Package, badge: lowStockCount },
    { path: "/caja", label: "Caja y Turnos", icon: Wallet },
    ...(isAdmin
      ? [{ path: "/proveedores", label: "Proveedores y Pedidos WA", icon: Truck }]
      : []),
    { path: "/clientes", label: "Clientes (Cta. Cte.)", icon: Users },
    ...(isAdmin
      ? [
          { path: "/estadisticas", label: "Estadísticas y Rubros", icon: BarChart3 },
          { path: "/auditoria", label: "Auditoría", icon: FileSearch },
          { path: "/usuarios", label: "Equipo y Permisos", icon: UserCog },
          { path: "/configuracion", label: "Configuración y Respaldo", icon: Settings },
        ]
      : []),
  ];

  const showImageBg =
    appearance.backgroundMode === "image" && Boolean(appearance.wallpaperUrl);

  return (
    <div className="relative flex min-h-screen flex-col text-foreground lg:flex-row">
      {/* Full-bleed offline wallpaper layer */}
      {showImageBg ? (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
        >
          <img
            src={appearance.wallpaperUrl}
            alt=""
            className="h-full w-full scale-[1.01] object-cover"
          />
          <div
            className="absolute inset-0 transition-colors duration-300"
            style={{
              backgroundColor:
                theme === "dark"
                  ? `rgba(6, 10, 8, ${appearance.overlayOpacity})`
                  : `rgba(246, 248, 247, ${appearance.overlayOpacity})`,
              backgroundImage:
                theme === "dark"
                  ? "radial-gradient(ellipse at 35% 30%, transparent 15%, rgba(5, 9, 7, 0.58) 100%)"
                  : "radial-gradient(ellipse at 35% 30%, transparent 25%, rgba(242, 245, 243, 0.52) 100%)",
            }}
          />
        </div>
      ) : (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 -z-10 bg-background"
        />
      )}

      {/* Desktop detached floating glass pill rail */}
      <aside className="hidden lg:flex lg:w-[88px] lg:shrink-0 lg:flex-col lg:items-center lg:py-4 lg:pl-4">
        <div className="sticky top-4 flex h-[calc(100vh-2rem)] w-[66px] flex-col items-center justify-between rounded-full glass-surface py-3.5">
          <div className="flex w-full flex-col items-center gap-2 px-2">
            <Link
              to="/"
              title="adrev.pos"
              aria-label="adrev.pos"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-border/70 bg-background/80 text-foreground transition-colors hover:border-brand-accent/60"
            >
              <AdrevLogo variant="mark" className="h-4.5 w-auto" />
            </Link>
            <div className="h-px w-7 bg-border" />
            <nav className="flex w-full flex-col items-center gap-1.5">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active =
                  item.path === "/" ? pathname === "/" : pathname.startsWith(item.path);
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    title={item.label}
                    aria-label={item.label}
                    className={cn(
                      "relative flex h-10 w-10 items-center justify-center rounded-full transition-colors duration-150",
                      active
                        ? "bg-brand-accent text-text-on-accent shadow-sm"
                        : "text-muted-foreground hover:bg-surface-elevated/70 hover:text-foreground"
                    )}
                  >
                    <Icon className="h-4.5 w-4.5 stroke-[1.8]" />
                    {item.badge > 0 ? (
                      <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[9px] font-bold text-white tabular-nums">
                        {item.badge > 99 ? "99+" : item.badge}
                      </span>
                    ) : null}
                  </Link>
                );
              })}
            </nav>
          </div>

          <button
            type="button"
            onClick={onLogout}
            title="Cerrar sesión"
            aria-label="Cerrar sesión"
            className="flex h-10 w-10 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-red-500/15 hover:text-danger cursor-pointer"
          >
            <LogOut className="h-4.5 w-4.5" />
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col pb-6">
        {/* Top floating HUD pills */}
        <header className="sticky top-0 z-30 px-4 pt-4 pb-2 sm:px-6">
          <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-2.5">
            <div className="flex min-w-0 items-center gap-2">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Abrir menú"
                className="glass-pill flex h-10 w-10 shrink-0 items-center justify-center text-foreground lg:hidden cursor-pointer"
              >
                <Menu className="h-4 w-4" />
              </button>

              <Link
                to="/"
                className="glass-pill inline-flex h-10 shrink-0 items-center gap-2.5 px-3.5"
              >
                <AdrevLogo variant="pos" className="h-4.5 w-auto text-foreground hidden sm:block" />
                <span className="hidden sm:inline h-3.5 w-px bg-border" />
                <span className="max-w-[180px] truncate text-xs font-bold text-foreground">
                  {storeInfo.nombre_comercio}
                </span>
              </Link>

              <Link
                to="/caja"
                className="glass-pill hidden md:inline-flex h-10 items-center gap-2 px-3.5 text-xs font-semibold text-foreground"
              >
                <span
                  className={cn(
                    "h-2 w-2 rounded-full",
                    shiftOpen ? "bg-emerald-400" : "bg-amber-400"
                  )}
                />
                {shiftOpen ? "Caja abierta" : "Caja cerrada"}
              </Link>

              <div
                className="glass-pill hidden xl:inline-flex h-10 items-center gap-1.5 px-3.5 font-mono text-[11px] text-muted-foreground"
                title={isTauri ? "Base SQLite local activa" : "Vista previa web con datos demo locales"}
              >
                <HardDrive className="h-3.5 w-3.5 text-brand-accent" />
                <span>{isTauri ? "Offline · SQLite" : "Vista Previa Local"}</span>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {isAdmin ? (
                <button
                  type="button"
                  onClick={() => setAiOpen(true)}
                  className="glass-pill inline-flex h-10 items-center gap-1.5 px-3.5 text-xs font-semibold text-foreground hover:border-brand-accent/60 transition-colors cursor-pointer"
                  title="Abrir Asistente Comercial IA"
                >
                  <Sparkles className="h-3.5 w-3.5 text-brand-accent" />
                  <span className="hidden sm:inline">Asistente IA</span>
                </button>
              ) : null}

              <button
                type="button"
                onClick={openPanel}
                className="glass-pill inline-flex h-10 items-center gap-1.5 px-3.5 text-xs font-semibold text-foreground hover:border-brand-accent/50 transition-colors cursor-pointer"
                title="Personalizar fondo y vidrio"
              >
                <Settings className="h-3.5 w-3.5 text-brand-accent" />
                <span className="hidden sm:inline">Apariencia</span>
              </button>

              <button
                type="button"
                onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
                aria-label="Cambiar modo claro u oscuro"
                className="glass-pill inline-flex h-10 w-10 items-center justify-center text-foreground hover:border-brand-accent/50 transition-colors cursor-pointer"
              >
                {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>

              <div className="glass-pill hidden sm:flex h-10 items-center gap-2 pl-1.5 pr-3.5">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand-accent text-xs font-bold text-text-on-accent">
                  {(user?.username || "A").slice(0, 1).toUpperCase()}
                </span>
                <div className="leading-tight">
                  <p className="max-w-[120px] truncate text-xs font-semibold text-foreground">
                    {user?.username}
                  </p>
                  <p className="text-[10px] text-muted-foreground">
                    {ROLE_LABELS[user?.rol] || user?.rol}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onLogout}
                className="glass-pill inline-flex h-10 items-center gap-1.5 px-3 text-xs font-semibold text-foreground hover:border-brand-accent/60 transition-colors cursor-pointer"
                title="Cambiar usuario"
              >
                <ArrowLeftRight className="h-3.5 w-3.5 text-brand-accent" />
                <span className="hidden md:inline">Cambiar</span>
              </button>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] min-w-0 flex-1 overflow-x-clip px-4 pt-3 sm:px-6">
          {children}
        </main>
      </div>

      {/* Narrow window navigation drawer */}
      {mobileMenuOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 flex w-72 max-w-[85vw] flex-col justify-between glass-surface rounded-r-3xl p-4">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <AdrevLogo variant="pos" className="h-5 w-auto text-foreground" />
                  <Badge tone="accent" className="mt-2">
                    {ROLE_LABELS[user?.rol] || user?.rol}
                  </Badge>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-full p-1.5 text-muted-foreground hover:bg-surface-elevated cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <nav className="space-y-1">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const active =
                    item.path === "/" ? pathname === "/" : pathname.startsWith(item.path);
                  return (
                    <Link
                      key={item.path}
                      to={item.path}
                      onClick={() => setMobileMenuOpen(false)}
                      className={cn(
                        "flex items-center justify-between rounded-xl px-3 py-2.5 text-xs font-semibold transition-colors",
                        active
                          ? "bg-brand-accent text-text-on-accent"
                          : "text-foreground hover:bg-surface-elevated/60"
                      )}
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon className="h-4 w-4" />
                        {item.label}
                      </span>
                      {item.badge > 0 ? (
                        <Badge tone="danger">{item.badge}</Badge>
                      ) : null}
                    </Link>
                  );
                })}
              </nav>
            </div>
            <button
              type="button"
              onClick={onLogout}
              className="flex items-center gap-2 rounded-xl border border-border px-3 py-2.5 text-xs font-semibold text-foreground hover:bg-surface-elevated cursor-pointer"
            >
              <LogOut className="h-4 w-4 text-brand-accent" />
              Cerrar sesión
            </button>
          </div>
        </div>
      ) : null}

      {/* Quick Appearance Drawer */}
      {panelOpen ? (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 bg-black/55 backdrop-blur-xs"
            onClick={closePanel}
          />
          <aside className="relative z-10 flex h-full w-full max-w-md flex-col overflow-y-auto glass-surface rounded-l-3xl p-5 sm:p-6">
            <div className="mb-5 flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-brand-accent">
                  Apariencia · Adaptive Theme
                </p>
                <h2 className="text-lg font-bold tracking-tight text-foreground">
                  Fondo y Glassmorphism
                </h2>
              </div>
              <button
                type="button"
                onClick={closePanel}
                className="rounded-full p-2 text-muted-foreground hover:bg-surface-elevated cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <AppearanceStudio mode="compact" />
          </aside>
        </div>
      ) : null}

      {isAdmin ? (
        <AiAssistantDrawer
          open={aiOpen}
          onClose={() => setAiOpen(false)}
          storeName={storeInfo.nombre_comercio || "Mi Comercio"}
        />
      ) : null}
    </div>
  );
}
