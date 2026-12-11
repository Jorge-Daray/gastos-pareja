"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { getSupabase, isSupabaseConfigured } from "@/lib/supabase";
import {
  addGoal,
  addMovement,
  addToGoal,
  deleteGoal,
  deleteMovement,
  getBudgets,
  getGoals,
  getMovements,
  setBudget,
} from "@/lib/store";
import {
  categoriesFor,
  currentMonth,
  EXPENSE_CATEGORIES,
  formatMXN,
  monthLabel,
  monthOf,
  todayISO,
  type Budget,
  type Movement,
  type MovementType,
  type Person,
  type SavingsGoal,
} from "@/lib/types";

type Tab = "resumen" | "agregar" | "movimientos" | "presupuesto" | "metas";

const TABS: { id: Tab; label: string }[] = [
  { id: "resumen", label: "Resumen" },
  { id: "agregar", label: "Agregar" },
  { id: "movimientos", label: "Movimientos" },
  { id: "presupuesto", label: "Presupuesto" },
  { id: "metas", label: "Metas" },
];

const CATEGORY_COLORS: Record<string, string> = {
  Comida: "bg-emerald-500",
  Transporte: "bg-sky-500",
  Casa: "bg-amber-500",
  Servicios: "bg-violet-500",
  Salud: "bg-rose-500",
  Ocio: "bg-fuchsia-500",
  Ropa: "bg-teal-500",
  Otros: "bg-slate-400",
  Sueldo: "bg-emerald-600",
  Extra: "bg-lime-500",
};

export default function Home() {
  // La fecha actual se fija después del montaje (en el cliente) para que
  // el prerender de Next.js no evalúe `new Date()` en el servidor.
  const [tab, setTab] = useState<Tab>("resumen");
  const [month, setMonth] = useState("");
  const [mDate, setMDate] = useState("");
  const [movements, setMovements] = useState<Movement[]>([]);
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [goals, setGoals] = useState<SavingsGoal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [person, setPerson] = useState<Person>("Jorge");

  // Auth (solo cuando Supabase está configurado)
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authMode, setAuthMode] = useState<"login" | "registro">("login");
  const [authBusy, setAuthBusy] = useState(false);
  const [authMsg, setAuthMsg] = useState("");

  // Formulario de movimiento
  const [mType, setMType] = useState<MovementType>("gasto");
  const [mAmount, setMAmount] = useState("");
  const [mCategory, setMCategory] = useState("Comida");
  const [mNote, setMNote] = useState("");
  const [saving, setSaving] = useState(false);

  // Presupuesto
  const [budgetEdits, setBudgetEdits] = useState<Record<string, string>>({});

  // Metas
  const [goalName, setGoalName] = useState("");
  const [goalTarget, setGoalTarget] = useState("");
  const [goalAdd, setGoalAdd] = useState<Record<string, string>>({});

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [ms, bs, gs] = await Promise.all([
        getMovements(),
        getBudgets(month),
        getGoals(),
      ]);
      setMovements(ms);
      setBudgets(bs);
      setGoals(gs);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudieron cargar los datos.");
    } finally {
      setLoading(false);
    }
  }, [month]);

  // Fecha actual al montar (solo en el cliente)
  useEffect(() => {
    setMonth(currentMonth());
    setMDate(todayISO());
  }, []);

  // Sesión de Supabase
  useEffect(() => {
    const sb = getSupabase();
    if (!sb) {
      setUserEmail(null);
      return;
    }
    sb.auth.getSession().then(({ data }) => {
      setUserEmail(data.session?.user.email ?? null);
    });
    const { data: listener } = sb.auth.onAuthStateChange((_event, session) => {
      setUserEmail(session?.user.email ?? null);
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (month && (!isSupabaseConfigured || userEmail)) loadAll();
  }, [loadAll, userEmail, month]);

  const monthMovements = useMemo(
    () => movements.filter((m) => monthOf(m.date) === month),
    [movements, month],
  );

  const summary = useMemo(() => {
    let income = 0;
    let expenses = 0;
    const byCat = new Map<string, number>();
    for (const m of monthMovements) {
      if (m.type === "ingreso") income += m.amount;
      else {
        expenses += m.amount;
        byCat.set(m.category, (byCat.get(m.category) ?? 0) + m.amount);
      }
    }
    return {
      income,
      expenses,
      balance: income - expenses,
      byCat: [...byCat.entries()].sort((a, b) => b[1] - a[1]),
    };
  }, [monthMovements]);

  const spentByCategory = useMemo(() => {
    const map = new Map<string, number>();
    for (const m of monthMovements) {
      if (m.type === "gasto") map.set(m.category, (map.get(m.category) ?? 0) + m.amount);
    }
    return map;
  }, [monthMovements]);

  function shiftMonth(delta: number) {
    const [y, m] = month.split("-").map(Number);
    const d = new Date(y, m - 1 + delta, 1);
    setMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
  }

  async function handleAddMovement(e: React.FormEvent) {
    e.preventDefault();
    const amount = Number(mAmount);
    if (!amount || amount <= 0) {
      setError("Escribe un monto mayor a 0.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      await addMovement({
        type: mType,
        amount,
        category: mCategory,
        date: mDate,
        note: mNote.trim(),
        person,
      });
      setMAmount("");
      setMNote("");
      await loadAll();
      setTab("resumen");
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo guardar.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteMovement(id: string) {
    if (!window.confirm("¿Eliminar este movimiento?")) return;
    try {
      await deleteMovement(id);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo eliminar.");
    }
  }

  async function handleSaveBudget(category: string) {
    const amount = Number(budgetEdits[category] ?? "");
    if (Number.isNaN(amount) || amount < 0) return;
    try {
      await setBudget(category, month, amount);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo guardar el presupuesto.");
    }
  }

  async function handleAddGoal(e: React.FormEvent) {
    e.preventDefault();
    const target = Number(goalTarget);
    if (!goalName.trim() || !target || target <= 0) {
      setError("Escribe el nombre de la meta y un monto mayor a 0.");
      return;
    }
    try {
      await addGoal({ name: goalName.trim(), target, saved: 0 });
      setGoalName("");
      setGoalTarget("");
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo crear la meta.");
    }
  }

  async function handleAddToGoal(id: string) {
    const amount = Number(goalAdd[id] ?? "");
    if (!amount || amount <= 0) return;
    try {
      await addToGoal(id, amount);
      setGoalAdd((p) => ({ ...p, [id]: "" }));
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo abonar a la meta.");
    }
  }

  async function handleAuth(e: React.FormEvent) {
    e.preventDefault();
    const sb = getSupabase();
    if (!sb) return;
    setAuthBusy(true);
    setAuthMsg("");
    try {
      if (authMode === "registro") {
        const { error } = await sb.auth.signUp({ email: authEmail, password: authPassword });
        if (error) throw error;
        setAuthMsg("Cuenta creada. Revisa tu correo para confirmar y luego inicia sesión.");
      } else {
        const { error } = await sb.auth.signInWithPassword({
          email: authEmail,
          password: authPassword,
        });
        if (error) throw error;
      }
    } catch (err) {
      setAuthMsg(err instanceof Error ? err.message : "Error al iniciar sesión.");
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleSignOut() {
    await getSupabase()?.auth.signOut();
  }

  // ---------- Pantalla de login (solo con Supabase) ----------
  if (isSupabaseConfigured && !userEmail) {
    return (
      <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center gap-4 bg-slate-50 px-4 py-8">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Gastos en Pareja</h1>
          <p className="mt-1 text-sm text-slate-600">
            Inicia sesión para ver los gastos compartidos con tu pareja.
          </p>
        </div>
        <form onSubmit={handleAuth} className="flex flex-col gap-3 rounded-2xl bg-white p-5 shadow-sm">
          <label className="text-sm font-medium text-slate-700">
            Correo
            <input
              type="email"
              required
              value={authEmail}
              onChange={(e) => setAuthEmail(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-base"
              placeholder="tu@correo.com"
            />
          </label>
          <label className="text-sm font-medium text-slate-700">
            Contraseña
            <input
              type="password"
              required
              minLength={6}
              value={authPassword}
              onChange={(e) => setAuthPassword(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-base"
              placeholder="Mínimo 6 caracteres"
            />
          </label>
          {authMsg && <p className="text-sm text-rose-600">{authMsg}</p>}
          <button
            type="submit"
            disabled={authBusy}
            className="rounded-lg bg-emerald-600 px-4 py-3 font-semibold text-white disabled:opacity-50"
          >
            {authBusy ? "Espera…" : authMode === "login" ? "Entrar" : "Crear cuenta"}
          </button>
          <button
            type="button"
            onClick={() => setAuthMode(authMode === "login" ? "registro" : "login")}
            className="text-sm text-emerald-700 underline"
          >
            {authMode === "login"
              ? "¿No tienes cuenta? Crear una"
              : "¿Ya tienes cuenta? Iniciar sesión"}
          </button>
        </form>
        <p className="text-center text-xs text-slate-500">
          Ambos usan su propio correo; los datos son del mismo hogar compartido.
        </p>
      </main>
    );
  }

  const maxCat = summary.byCat[0]?.[1] ?? 0;

  return (
    <main className="mx-auto min-h-screen w-full max-w-md bg-slate-50 pb-24">
      <header className="sticky top-0 z-10 border-b border-slate-200 bg-white px-4 py-3">
        <div className="flex items-center justify-between">
          <h1 className="text-lg font-bold text-slate-900">Gastos en Pareja</h1>
          {isSupabaseConfigured ? (
            <button onClick={handleSignOut} className="text-xs text-slate-500 underline">
              Salir ({userEmail})
            </button>
          ) : (
            <span className="rounded-full bg-amber-100 px-2 py-1 text-[11px] font-semibold text-amber-800">
              Modo demo — sin Supabase
            </span>
          )}
        </div>
        <div className="mt-2 flex items-center justify-between gap-2">
          <button onClick={() => shiftMonth(-1)} className="rounded-lg bg-slate-100 px-3 py-1 text-lg" aria-label="Mes anterior">‹</button>
          <span className="font-semibold text-slate-800">{month ? monthLabel(month) : "…"}</span>
          <button onClick={() => shiftMonth(1)} className="rounded-lg bg-slate-100 px-3 py-1 text-lg" aria-label="Mes siguiente">›</button>
        </div>
        {!isSupabaseConfigured && (
          <div className="mt-2 flex gap-2">
            <span className="text-xs text-slate-500">¿Quién registra?</span>
            {(["Jorge", "Pareja"] as Person[]).map((p) => (
              <button
                key={p}
                onClick={() => setPerson(p)}
                className={`rounded-full px-3 py-1 text-xs font-semibold ${
                  person === p ? "bg-emerald-600 text-white" : "bg-slate-100 text-slate-700"
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        )}
      </header>

      {error && (
        <p className="mx-4 mt-3 rounded-lg bg-rose-100 px-3 py-2 text-sm text-rose-700">{error}</p>
      )}

      {loading ? (
        <p className="px-4 py-8 text-center text-slate-500">Cargando…</p>
      ) : (
        <div className="px-4 pt-4">
          {tab === "resumen" && (
            <section className="flex flex-col gap-4">
              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-2xl bg-white p-3 shadow-sm">
                  <p className="text-xs text-slate-500">Ingresos</p>
                  <p className="font-bold text-emerald-600">{formatMXN(summary.income)}</p>
                </div>
                <div className="rounded-2xl bg-white p-3 shadow-sm">
                  <p className="text-xs text-slate-500">Gastos</p>
                  <p className="font-bold text-rose-600">{formatMXN(summary.expenses)}</p>
                </div>
                <div className="rounded-2xl bg-white p-3 shadow-sm">
                  <p className="text-xs text-slate-500">Balance</p>
                  <p className={`font-bold ${summary.balance >= 0 ? "text-slate-900" : "text-rose-600"}`}>
                    {formatMXN(summary.balance)}
                  </p>
                </div>
              </div>

              <div className="rounded-2xl bg-white p-4 shadow-sm">
                <h2 className="font-semibold text-slate-900">Gasto por categoría</h2>
                {summary.byCat.length === 0 ? (
                  <p className="mt-2 text-sm text-slate-500">
                    Aún no hay gastos este mes. Agrega el primero en la pestaña “Agregar”.
                  </p>
                ) : (
                  <ul className="mt-3 flex flex-col gap-3">
                    {summary.byCat.map(([cat, total]) => (
                      <li key={cat}>
                        <div className="flex justify-between text-sm">
                          <span className="text-slate-700">{cat}</span>
                          <span className="font-semibold text-slate-900">{formatMXN(total)}</span>
                        </div>
                        <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className={`h-full rounded-full ${CATEGORY_COLORS[cat] ?? "bg-slate-400"}`}
                            style={{ width: `${maxCat ? (total / maxCat) * 100 : 0}%` }}
                          />
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="rounded-2xl bg-white p-4 shadow-sm">
                <h2 className="font-semibold text-slate-900">Últimos movimientos</h2>
                {monthMovements.length === 0 ? (
                  <p className="mt-2 text-sm text-slate-500">Sin movimientos este mes.</p>
                ) : (
                  <ul className="mt-2 divide-y divide-slate-100">
                    {monthMovements.slice(0, 5).map((m) => (
                      <li key={m.id} className="flex justify-between py-2 text-sm">
                        <span className="text-slate-700">
                          {m.category} · {m.person}
                          <span className="block text-xs text-slate-400">{m.date}{m.note ? ` — ${m.note}` : ""}</span>
                        </span>
                        <span className={`font-semibold ${m.type === "ingreso" ? "text-emerald-600" : "text-rose-600"}`}>
                          {m.type === "ingreso" ? "+" : "−"}{formatMXN(m.amount)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>
          )}

          {tab === "agregar" && (
            <form onSubmit={handleAddMovement} className="flex flex-col gap-3 rounded-2xl bg-white p-4 shadow-sm">
              <h2 className="font-semibold text-slate-900">Nuevo movimiento</h2>
              <div className="grid grid-cols-2 gap-2">
                {(["gasto", "ingreso"] as MovementType[]).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => {
                      setMType(t);
                      setMCategory(categoriesFor(t)[0]);
                    }}
                    className={`rounded-lg py-2 font-semibold ${
                      mType === t
                        ? t === "gasto"
                          ? "bg-rose-600 text-white"
                          : "bg-emerald-600 text-white"
                        : "bg-slate-100 text-slate-700"
                    }`}
                  >
                    {t === "gasto" ? "Gasto" : "Ingreso"}
                  </button>
                ))}
              </div>
              <label className="text-sm font-medium text-slate-700">
                Monto (MXN)
                <input
                  type="number"
                  inputMode="decimal"
                  min="1"
                  step="0.01"
                  required
                  value={mAmount}
                  onChange={(e) => setMAmount(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-lg"
                  placeholder="0.00"
                />
              </label>
              <label className="text-sm font-medium text-slate-700">
                Categoría
                <select
                  value={mCategory}
                  onChange={(e) => setMCategory(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-base"
                >
                  {categoriesFor(mType).map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </label>
              <label className="text-sm font-medium text-slate-700">
                Fecha
                <input
                  type="date"
                  required
                  value={mDate}
                  onChange={(e) => setMDate(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-base"
                />
              </label>
              <label className="text-sm font-medium text-slate-700">
                ¿Quién lo registró?
                <select
                  value={person}
                  onChange={(e) => setPerson(e.target.value as Person)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-base"
                >
                  <option value="Jorge">Jorge</option>
                  <option value="Pareja">Pareja</option>
                </select>
              </label>
              <label className="text-sm font-medium text-slate-700">
                Nota (opcional)
                <input
                  type="text"
                  value={mNote}
                  onChange={(e) => setMNote(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-base"
                  placeholder="Ej. Súper de la semana"
                  maxLength={120}
                />
              </label>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-emerald-600 px-4 py-3 font-semibold text-white disabled:opacity-50"
              >
                {saving ? "Guardando…" : "Guardar movimiento"}
              </button>
            </form>
          )}

          {tab === "movimientos" && (
            <section className="rounded-2xl bg-white p-4 shadow-sm">
              <h2 className="font-semibold text-slate-900">Movimientos de {monthLabel(month)}</h2>
              {monthMovements.length === 0 ? (
                <p className="mt-2 text-sm text-slate-500">No hay movimientos este mes.</p>
              ) : (
                <ul className="mt-2 divide-y divide-slate-100">
                  {monthMovements.map((m) => (
                    <li key={m.id} className="flex items-start justify-between gap-2 py-3">
                      <div className="text-sm">
                        <p className="font-medium text-slate-800">
                          {m.category} · {m.person}
                        </p>
                        <p className="text-xs text-slate-400">
                          {m.date}{m.note ? ` — ${m.note}` : ""}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={`text-sm font-semibold ${m.type === "ingreso" ? "text-emerald-600" : "text-rose-600"}`}>
                          {m.type === "ingreso" ? "+" : "−"}{formatMXN(m.amount)}
                        </span>
                        <button
                          onClick={() => handleDeleteMovement(m.id)}
                          className="rounded-lg bg-slate-100 px-2 py-1 text-xs text-rose-600"
                          aria-label="Eliminar movimiento"
                        >
                          Eliminar
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          {tab === "presupuesto" && (
            <section className="flex flex-col gap-3">
              <div className="rounded-2xl bg-white p-4 shadow-sm">
                <h2 className="font-semibold text-slate-900">Presupuesto de {monthLabel(month)}</h2>
                <p className="mt-1 text-sm text-slate-500">
                  Pon el tope mensual por categoría. La barra muestra cuánto llevas gastado.
                </p>
              </div>
              {EXPENSE_CATEGORIES.map((cat) => {
                const budget = budgets.find((b) => b.category === cat);
                const spent = spentByCategory.get(cat) ?? 0;
                const limit = budget?.amount ?? 0;
                const pct = limit > 0 ? Math.min(100, Math.round((spent / limit) * 100)) : 0;
                return (
                  <div key={cat} className="rounded-2xl bg-white p-4 shadow-sm">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-slate-800">{cat}</span>
                      <span className="text-sm text-slate-500">
                        {formatMXN(spent)} / {limit > 0 ? formatMXN(limit) : "sin tope"}
                      </span>
                    </div>
                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={`h-full rounded-full ${pct >= 100 ? "bg-rose-500" : pct >= 80 ? "bg-amber-500" : "bg-emerald-500"}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="mt-2 flex gap-2">
                      <input
                        type="number"
                        inputMode="decimal"
                        min="0"
                        step="1"
                        placeholder="Tope mensual en MXN"
                        value={budgetEdits[cat] ?? (budget ? String(budget.amount) : "")}
                        onChange={(e) => setBudgetEdits((p) => ({ ...p, [cat]: e.target.value }))}
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                      <button
                        onClick={() => handleSaveBudget(cat)}
                        className="shrink-0 rounded-lg bg-slate-900 px-3 py-2 text-sm font-semibold text-white"
                      >
                        Guardar
                      </button>
                    </div>
                  </div>
                );
              })}
            </section>
          )}

          {tab === "metas" && (
            <section className="flex flex-col gap-3">
              <form onSubmit={handleAddGoal} className="flex flex-col gap-2 rounded-2xl bg-white p-4 shadow-sm">
                <h2 className="font-semibold text-slate-900">Nueva meta de ahorro</h2>
                <input
                  type="text"
                  value={goalName}
                  onChange={(e) => setGoalName(e.target.value)}
                  placeholder="Ej. Vacaciones, fondo de emergencia"
                  maxLength={80}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-base"
                />
                <input
                  type="number"
                  inputMode="decimal"
                  min="1"
                  step="1"
                  value={goalTarget}
                  onChange={(e) => setGoalTarget(e.target.value)}
                  placeholder="Meta en MXN"
                  className="rounded-lg border border-slate-300 px-3 py-2 text-base"
                />
                <button type="submit" className="rounded-lg bg-emerald-600 px-4 py-2 font-semibold text-white">
                  Crear meta
                </button>
              </form>
              {goals.length === 0 ? (
                <p className="rounded-2xl bg-white p-4 text-sm text-slate-500 shadow-sm">
                  Aún no tienes metas. Crea una arriba, por ejemplo un fondo de emergencia.
                </p>
              ) : (
                goals.map((g) => {
                  const pct = Math.min(100, Math.round((g.saved / g.target) * 100));
                  return (
                    <div key={g.id} className="rounded-2xl bg-white p-4 shadow-sm">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-medium text-slate-800">{g.name}</p>
                          <p className="text-sm text-slate-500">
                            {formatMXN(g.saved)} de {formatMXN(g.target)} · {pct}%
                          </p>
                        </div>
                        <button
                          onClick={async () => {
                            if (!window.confirm(`¿Eliminar la meta “${g.name}”?`)) return;
                            await deleteGoal(g.id);
                            await loadAll();
                          }}
                          className="rounded-lg bg-slate-100 px-2 py-1 text-xs text-rose-600"
                        >
                          Eliminar
                        </button>
                      </div>
                      <div className="mt-2 h-3 overflow-hidden rounded-full bg-slate-100">
                        <div className="h-full rounded-full bg-emerald-500" style={{ width: `${pct}%` }} />
                      </div>
                      <div className="mt-3 flex gap-2">
                        <input
                          type="number"
                          inputMode="decimal"
                          min="1"
                          step="1"
                          placeholder="Abonar en MXN"
                          value={goalAdd[g.id] ?? ""}
                          onChange={(e) => setGoalAdd((p) => ({ ...p, [g.id]: e.target.value }))}
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                        />
                        <button
                          onClick={() => handleAddToGoal(g.id)}
                          className="shrink-0 rounded-lg bg-emerald-600 px-3 py-2 text-sm font-semibold text-white"
                        >
                          Abonar
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </section>
          )}
        </div>
      )}

      <nav className="fixed inset-x-0 bottom-0 z-10 border-t border-slate-200 bg-white">
        <div className="mx-auto grid max-w-md grid-cols-5">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`py-3 text-xs font-semibold ${
                tab === t.id ? "text-emerald-700" : "text-slate-500"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </nav>
    </main>
  );
}
