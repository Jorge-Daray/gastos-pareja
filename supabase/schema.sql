-- ============================================================
-- Gastos en Pareja — esquema de Supabase
-- ============================================================
-- Cómo usarlo:
--   1. Crea un proyecto gratis en https://supabase.com/dashboard
--   2. En el panel de Supabase ve a: SQL Editor -> New query
--   3. Pega todo este archivo y pulsa "Run".
--   4. Activa Email Auth en: Authentication -> Providers -> Email
--      (crea dos usuarios: el correo de Jorge y el de su pareja).
--
-- Seguridad (RLS): es UN solo hogar compartido. Cualquier usuario
-- autenticado puede leer/escribir los datos del hogar, y nadie sin
-- sesión puede ver nada. Es simple a propósito: si algún día quieren
-- varios hogares separados, habría que añadir una columna
-- household_id y filtrar por ella.
-- ============================================================

-- Movimientos: ingresos y gastos
create table if not exists public.movements (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('ingreso', 'gasto')),
  amount numeric(12, 2) not null check (amount > 0),
  category text not null,
  date date not null,
  note text not null default '',
  person text not null check (person in ('Jorge', 'Pareja')),
  created_at timestamptz not null default now()
);

-- Presupuestos mensuales por categoría (un renglón por categoría+mes)
create table if not exists public.budgets (
  id uuid primary key default gen_random_uuid(),
  category text not null,
  month text not null, -- formato YYYY-MM, ej. '2026-12'
  amount numeric(12, 2) not null check (amount >= 0),
  created_at timestamptz not null default now(),
  unique (category, month)
);

-- Metas de ahorro
create table if not exists public.savings_goals (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  target numeric(12, 2) not null check (target > 0),
  saved numeric(12, 2) not null default 0 check (saved >= 0),
  created_at timestamptz not null default now()
);

-- Perfiles / miembros del hogar (opcional, para mostrar quién es quién)
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (display_name in ('Jorge', 'Pareja')),
  created_at timestamptz not null default now()
);

-- Índices útiles
create index if not exists movements_date_idx on public.movements (date desc);
create index if not exists movements_category_idx on public.movements (category);
create index if not exists budgets_month_idx on public.budgets (month);

-- ============================================================
-- Row Level Security (RLS)
-- ============================================================
alter table public.movements enable row level security;
alter table public.budgets enable row level security;
alter table public.savings_goals enable row level security;
alter table public.profiles enable row level security;

-- Hogar compartido: cualquier usuario autenticado puede hacer todo.
-- Los anónimos (sin sesión) no pueden leer ni escribir nada.

create policy "Hogar: leer movimientos"
  on public.movements for select to authenticated using (true);

create policy "Hogar: crear movimientos"
  on public.movements for insert to authenticated with check (true);

create policy "Hogar: borrar movimientos"
  on public.movements for delete to authenticated using (true);

create policy "Hogar: leer presupuestos"
  on public.budgets for select to authenticated using (true);

create policy "Hogar: crear o actualizar presupuestos"
  on public.budgets for insert to authenticated with check (true);

create policy "Hogar: actualizar presupuestos"
  on public.budgets for update to authenticated using (true) with check (true);

create policy "Hogar: leer metas"
  on public.savings_goals for select to authenticated using (true);

create policy "Hogar: crear metas"
  on public.savings_goals for insert to authenticated with check (true);

create policy "Hogar: actualizar metas"
  on public.savings_goals for update to authenticated using (true) with check (true);

create policy "Hogar: borrar metas"
  on public.savings_goals for delete to authenticated using (true);

create policy "Cada quien ve su perfil"
  on public.profiles for select to authenticated using (true);

create policy "Cada quien crea su perfil"
  on public.profiles for insert to authenticated with check (auth.uid() = id);
