import React, { useCallback, useEffect, useState } from "react";
import { KeyRound, Trash2, UserPlus, Users } from "lucide-react";
import { Badge, Button, Card, CardHeader, CardTitle, Input, Modal } from "../components/ui/Primitives";
import { createUser, deleteUser, listUsers, resetUserPassword } from "../lib/posDb";

export default function UsersPage({ user }) {
  const [users, setUsers] = useState([]);
  const [username, setUsername] = useState("");
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [rol, setRol] = useState("EMPLEADO");
  const [maxDiscount, setMaxDiscount] = useState("5");
  const [msg, setMsg] = useState(null);

  const [resetTarget, setResetTarget] = useState(null);
  const [newPwd, setNewPwd] = useState("");

  const rolesAllowed = user?.rol === "CREADOR" ? ["ADMINISTRADOR", "EMPLEADO"] : ["EMPLEADO"];

  const loadAll = useCallback(async () => {
    setUsers(await listUsers());
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function handleCreate(e) {
    e.preventDefault();
    setMsg(null);
    try {
      await createUser({
        username,
        password,
        rol,
        nombre_completo: fullName,
        tope_descuento: Number(maxDiscount || 0),
      });
      setUsername("");
      setFullName("");
      setPassword("");
      setMaxDiscount("5");
      setMsg({ type: "success", text: "Cuenta creada con contraseña cifrada (SHA-256)." });
      await loadAll();
    } catch (err) {
      setMsg({ type: "error", text: err.message });
    }
  }

  async function handleReset(e) {
    e.preventDefault();
    if (!resetTarget) return;
    await resetUserPassword(resetTarget.id, newPwd);
    setResetTarget(null);
    setNewPwd("");
    setMsg({ type: "success", text: "Contraseña restablecida." });
  }

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      <Card className="lg:col-span-5 h-max space-y-4">
        <CardHeader className="mb-0">
          <CardTitle className="flex items-center gap-2">
            <UserPlus className="h-4 w-4 text-brand-accent" />
            Nueva cuenta de equipo
          </CardTitle>
        </CardHeader>

        {msg ? (
          <div className={`rounded-xl border px-3 py-2 text-xs font-medium ${msg.type === "error" ? "border-red-500/40 bg-red-500/12 text-red-400" : "border-emerald-500/40 bg-emerald-500/12 text-emerald-400"}`}>
            {msg.text}
          </div>
        ) : null}

        <form onSubmit={handleCreate} className="space-y-3.5">
          <Input label="Usuario (sin espacios) *" value={username} onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/\s/g, ""))} required />
          <Input label="Nombre completo" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Ej: Lucía Fernández" />
          <Input label="Contraseña *" type="text" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Mínimo 4 caracteres" required />
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold">Rol</label>
              <select value={rol} onChange={(e) => setRol(e.target.value)} className="h-10 w-full rounded-xl border border-border bg-background/70 px-3 text-xs font-semibold">
                {rolesAllowed.map((r) => <option key={r} value={r}>{r}</option>)}
              </select>
            </div>
            <Input label="Tope descuento (%)" type="number" min="0" max="100" value={maxDiscount} onChange={(e) => setMaxDiscount(e.target.value)} />
          </div>
          <Button type="submit" className="w-full">Crear usuario</Button>
        </form>
      </Card>

      <Card className="lg:col-span-7">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="h-4 w-4 text-brand-accent" />
            Personal activo ({users.length})
          </CardTitle>
        </CardHeader>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-border text-muted-foreground">
                <th className="py-2 pr-3">Usuario</th>
                <th className="py-2 px-3">Rol</th>
                <th className="py-2 px-3 text-right">Tope desc.</th>
                <th className="py-2 pl-3 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="py-3 pr-3">
                    <p className="font-semibold text-foreground">{u.username}</p>
                    <p className="text-[11px] text-muted-foreground">{u.nombre_completo}</p>
                  </td>
                  <td className="py-3 px-3"><Badge tone={u.rol === "ADMINISTRADOR" ? "accent" : "neutral"}>{u.rol}</Badge></td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums">{u.tope_descuento}%</td>
                  <td className="py-3 pl-3 text-right">
                    <div className="inline-flex gap-1.5">
                      <Button size="sm" variant="ghost" title="Cambiar clave" onClick={() => setResetTarget(u)}>
                        <KeyRound className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        title="Eliminar"
                        onClick={async () => {
                          if (!window.confirm(`¿Eliminar usuario "${u.username}"?`)) return;
                          await deleteUser(u.id);
                          loadAll();
                        }}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-danger" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal open={Boolean(resetTarget)} onClose={() => setResetTarget(null)} title={`Cambiar clave · ${resetTarget?.username || ""}`}>
        <form onSubmit={handleReset} className="space-y-4">
          <Input label="Nueva contraseña *" value={newPwd} onChange={(e) => setNewPwd(e.target.value)} required />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setResetTarget(null)}>Cancelar</Button>
            <Button type="submit">Actualizar clave</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
