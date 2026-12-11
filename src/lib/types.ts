export type Person = "Jorge" | "Pareja";

export type MovementType = "ingreso" | "gasto";

export interface Movement {
  id: string;
  type: MovementType;
  amount: number;
  category: string;
  date: string; // YYYY-MM-DD
  note: string;
  person: Person;
  created_at?: string;
}

export interface Budget {
  id: string;
  category: string;
  month: string; // YYYY-MM
  amount: number;
}

export interface SavingsGoal {
  id: string;
  name: string;
  target: number;
  saved: number;
  created_at?: string;
}

export const EXPENSE_CATEGORIES = [
  "Comida",
  "Transporte",
  "Casa",
  "Servicios",
  "Salud",
  "Ocio",
  "Ropa",
  "Otros",
] as const;

export const INCOME_CATEGORIES = ["Sueldo", "Extra", "Otros"] as const;

export function categoriesFor(type: MovementType): readonly string[] {
  return type === "ingreso" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
}

export function monthOf(date: string): string {
  return date.slice(0, 7);
}

export function todayISO(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function currentMonth(): string {
  return todayISO().slice(0, 7);
}

export function formatMXN(n: number): string {
  return new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN",
    maximumFractionDigits: 0,
  }).format(n);
}

export function monthLabel(month: string): string {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(y, m - 1, 1);
  const label = new Intl.DateTimeFormat("es-MX", {
    month: "long",
    year: "numeric",
  }).format(d);
  return label.charAt(0).toUpperCase() + label.slice(1);
}

export function uid(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}
