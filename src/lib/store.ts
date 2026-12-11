import { getSupabase, isSupabaseConfigured } from "./supabase";
import { uid, type Budget, type Movement, type SavingsGoal } from "./types";

/**
 * Capa de datos única para toda la app.
 *
 * - Si NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_ANON_KEY están
 *   configuradas, Supabase es la fuente de verdad (datos compartidos
 *   entre Jorge y su pareja).
 * - Si no, todo se guarda en localStorage del navegador (modo demo).
 */

const LS_MOVEMENTS = "gastos-pareja:movements";
const LS_BUDGETS = "gastos-pareja:budgets";
const LS_GOALS = "gastos-pareja:goals";

function lsRead<T>(key: string): T[] {
  if (typeof window === "undefined") return [];
  try {
    return JSON.parse(localStorage.getItem(key) ?? "[]") as T[];
  } catch {
    return [];
  }
}

function lsWrite<T>(key: string, value: T[]): void {
  localStorage.setItem(key, JSON.stringify(value));
}

// ---------- Movimientos ----------

export async function getMovements(): Promise<Movement[]> {
  const sb = getSupabase();
  if (sb) {
    const { data, error } = await sb
      .from("movements")
      .select("*")
      .order("date", { ascending: false })
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return (data ?? []) as Movement[];
  }
  return lsRead<Movement>(LS_MOVEMENTS).sort((a, b) =>
    b.date.localeCompare(a.date),
  );
}

export async function addMovement(
  m: Omit<Movement, "id" | "created_at">,
): Promise<Movement> {
  const sb = getSupabase();
  if (sb) {
    const { data, error } = await sb
      .from("movements")
      .insert({
        type: m.type,
        amount: m.amount,
        category: m.category,
        date: m.date,
        note: m.note,
        person: m.person,
      })
      .select()
      .single();
    if (error) throw new Error(error.message);
    return data as Movement;
  }
  const created: Movement = { ...m, id: uid(), created_at: new Date().toISOString() };
  lsWrite(LS_MOVEMENTS, [...lsRead<Movement>(LS_MOVEMENTS), created]);
  return created;
}

export async function deleteMovement(id: string): Promise<void> {
  const sb = getSupabase();
  if (sb) {
    const { error } = await sb.from("movements").delete().eq("id", id);
    if (error) throw new Error(error.message);
    return;
  }
  lsWrite(
    LS_MOVEMENTS,
    lsRead<Movement>(LS_MOVEMENTS).filter((m) => m.id !== id),
  );
}

// ---------- Presupuestos ----------

export async function getBudgets(month: string): Promise<Budget[]> {
  const sb = getSupabase();
  if (sb) {
    const { data, error } = await sb
      .from("budgets")
      .select("*")
      .eq("month", month);
    if (error) throw new Error(error.message);
    return (data ?? []) as Budget[];
  }
  return lsRead<Budget>(LS_BUDGETS).filter((b) => b.month === month);
}

export async function setBudget(
  category: string,
  month: string,
  amount: number,
): Promise<void> {
  const sb = getSupabase();
  if (sb) {
    const { error } = await sb
      .from("budgets")
      .upsert({ category, month, amount }, { onConflict: "category,month" });
    if (error) throw new Error(error.message);
    return;
  }
  const all = lsRead<Budget>(LS_BUDGETS);
  const i = all.findIndex((b) => b.category === category && b.month === month);
  if (i >= 0) all[i] = { ...all[i], amount };
  else all.push({ id: uid(), category, month, amount });
  lsWrite(LS_BUDGETS, all);
}

// ---------- Metas de ahorro ----------

export async function getGoals(): Promise<SavingsGoal[]> {
  const sb = getSupabase();
  if (sb) {
    const { data, error } = await sb
      .from("savings_goals")
      .select("*")
      .order("created_at", { ascending: true });
    if (error) throw new Error(error.message);
    return (data ?? []) as SavingsGoal[];
  }
  return lsRead<SavingsGoal>(LS_GOALS);
}

export async function addGoal(
  g: Omit<SavingsGoal, "id" | "created_at">,
): Promise<SavingsGoal> {
  const sb = getSupabase();
  if (sb) {
    const { data, error } = await sb
      .from("savings_goals")
      .insert({ name: g.name, target: g.target, saved: g.saved })
      .select()
      .single();
    if (error) throw new Error(error.message);
    return data as SavingsGoal;
  }
  const created: SavingsGoal = {
    ...g,
    id: uid(),
    created_at: new Date().toISOString(),
  };
  lsWrite(LS_GOALS, [...lsRead<SavingsGoal>(LS_GOALS), created]);
  return created;
}

export async function addToGoal(id: string, amount: number): Promise<void> {
  const sb = getSupabase();
  if (sb) {
    const { data, error } = await sb
      .from("savings_goals")
      .select("saved")
      .eq("id", id)
      .single();
    if (error) throw new Error(error.message);
    const { error: err2 } = await sb
      .from("savings_goals")
      .update({ saved: (data?.saved ?? 0) + amount })
      .eq("id", id);
    if (err2) throw new Error(err2.message);
    return;
  }
  lsWrite(
    LS_GOALS,
    lsRead<SavingsGoal>(LS_GOALS).map((g) =>
      g.id === id ? { ...g, saved: g.saved + amount } : g,
    ),
  );
}

export async function deleteGoal(id: string): Promise<void> {
  const sb = getSupabase();
  if (sb) {
    const { error } = await sb.from("savings_goals").delete().eq("id", id);
    if (error) throw new Error(error.message);
    return;
  }
  lsWrite(
    LS_GOALS,
    lsRead<SavingsGoal>(LS_GOALS).filter((g) => g.id !== id),
  );
}

export { isSupabaseConfigured };
