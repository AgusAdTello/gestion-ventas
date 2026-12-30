import React, { useCallback, useEffect, useState } from "react";
import { HashRouter, Navigate, Route, Routes } from "react-router-dom";
import { initDB } from "./db";
import { getOpenShift, listProducts } from "./lib/posDb";
import { isTauriRuntime } from "./lib/external";
import { ThemeAppearanceProvider } from "./components/theme/ThemeAppearanceProvider";
import { AppShell } from "./components/layout/AppShell";
import LoginPage from "./pages/LoginPage";
import DashboardPage from "./pages/DashboardPage";
import PosPage from "./pages/PosPage";
import InventoryPage from "./pages/InventoryPage";
import CashPage from "./pages/CashPage";
import SuppliersPage from "./pages/SuppliersPage";
import CustomersPage from "./pages/CustomersPage";
import AnalyticsPage from "./pages/AnalyticsPage";
import AuditPage from "./pages/AuditPage";
import UsersPage from "./pages/UsersPage";
import SettingsPage from "./pages/SettingsPage";

function AppContent() {
  const [user, setUser] = useState(null);
  const [lowStockCount, setLowStockCount] = useState(0);
  const [shiftOpen, setShiftOpen] = useState(false);

  useEffect(() => {
    if (isTauriRuntime()) {
      initDB().catch(console.error);
    }
  }, []);

  const refreshBadges = useCallback(async () => {
    try {
      const [products, shift] = await Promise.all([listProducts(), getOpenShift()]);
      setLowStockCount(
        products.filter((p) => Number(p.stock) <= Number(p.stock_minimo ?? 4)).length
      );
      setShiftOpen(Boolean(shift));
    } catch {
      // Ignore before DB ready
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    refreshBadges();
    const t = window.setInterval(refreshBadges, 10000);
    return () => window.clearInterval(t);
  }, [user, refreshBadges]);

  if (!user) {
    return <LoginPage onLogin={setUser} />;
  }

  const isAdmin = user.rol === "CREADOR" || user.rol === "ADMINISTRADOR";

  return (
    <HashRouter>
      <AppShell
        user={user}
        onLogout={() => setUser(null)}
        lowStockCount={lowStockCount}
        shiftOpen={shiftOpen}
      >
        <Routes>
          <Route path="/" element={<DashboardPage user={user} />} />
          <Route path="/pos" element={<PosPage user={user} onDataChanged={refreshBadges} />} />
          <Route path="/inventario" element={<InventoryPage user={user} onDataChanged={refreshBadges} />} />
          <Route path="/caja" element={<CashPage user={user} onDataChanged={refreshBadges} />} />
          <Route path="/clientes" element={<CustomersPage user={user} />} />
          {isAdmin ? (
            <>
              <Route path="/proveedores" element={<SuppliersPage user={user} onDataChanged={refreshBadges} />} />
              <Route path="/estadisticas" element={<AnalyticsPage user={user} />} />
              <Route path="/auditoria" element={<AuditPage user={user} />} />
              <Route path="/usuarios" element={<UsersPage user={user} />} />
              <Route path="/configuracion" element={<SettingsPage user={user} onDataChanged={refreshBadges} />} />
            </>
          ) : null}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AppShell>
    </HashRouter>
  );
}

export default function App() {
  return (
    <ThemeAppearanceProvider>
      <AppContent />
    </ThemeAppearanceProvider>
  );
}
