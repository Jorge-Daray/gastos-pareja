# Gastos en Pareja 💚

App web para llevar los gastos de Jorge y su pareja: ingresos, gastos por
categoría, presupuesto mensual compartido y metas de ahorro. En español,
en pesos (MXN) y pensada para el celular.

- **Sin anuncios, sin rastreo y sin dependencias de pago.**
- **Frontend:** Next.js (App Router) + Tailwind, desplegable gratis en Vercel.
- **Datos:** Supabase (Postgres + Auth). Si no hay Supabase configurado,
  la app funciona en **modo demo** guardando todo en el localStorage del
  navegador (cada celular ve solo sus datos hasta conectar Supabase).

## Qué incluye

1. **Agregar movimientos:** ingreso o gasto, monto, categoría, fecha, nota y
   quién lo registró (Jorge / Pareja).
2. **Resumen mensual:** ingresos, gastos, balance y gasto por categoría con
   barras. Se puede cambiar de mes con las flechas.
3. **Presupuesto:** tope mensual por categoría con barra de avance
   (verde → ámbar → rojo).
4. **Metas de ahorro:** nombre, monto objetivo, lo ahorrado, barra de
   progreso, abonos y eliminar.
5. **Movimientos:** historial del mes con opción de eliminar.
6. **Login:** con Supabase Auth por correo y contraseña; los dos usan su
   propio correo y ven los mismos datos del hogar.

Categorías de gasto: Comida, Transporte, Casa, Servicios, Salud, Ocio,
Ropa, Otros. Categorías de ingreso: Sueldo, Extra, Otros.

## Correr en local

```bash
cd gastos-pareja
npm install
npm run dev
```

Abre http://localhost:3000. Sin variables de entorno verás el aviso
“Modo demo — sin Supabase” y todo se guarda en tu navegador.

## Conectar Supabase (gratis, para sincronizar los dos celulares)

### 1. Crea el proyecto

1. Entra a https://supabase.com/dashboard y crea una cuenta (gratis).
2. **New project** → ponle nombre, por ejemplo `gastos-pareja` →
   genera una contraseña de base de datos y guárdala → elige la región
   más cercana (por ejemplo US East) → **Create new project**.
3. Espera a que el proyecto se cree (tarda ~1 minuto).

### 2. Crea las tablas

1. En el menú izquierdo ve a **SQL Editor** → **New query**.
2. Abre el archivo `supabase/schema.sql` de este proyecto, copia todo su
   contenido y pégalo en el editor.
3. Pulsa **Run**. Esto crea las tablas `movements`, `budgets`,
   `savings_goals` y `profiles`, y activa la seguridad (RLS) para que
   solo usuarios con sesión puedan ver los datos del hogar.

### 3. Activa el login por correo

1. Ve a **Authentication** → **Providers** → **Email** y asegúrate de
   que esté activado (viene activado por defecto).
2. Ve a **Authentication** → **Users** → **Add user** y crea un usuario
   para Jorge y otro para su pareja (correo + contraseña). Marca
   “Auto Confirm User” para no tener que confirmar por correo.

### 4. Copia la URL y la clave

1. Ve a **Project Settings** (el engrane) → **API**.
2. Copia **Project URL** y la clave **anon / public**.

### 5. Configura las variables de entorno

En local, crea un archivo `.env.local` en la raíz del proyecto:

```bash
NEXT_PUBLIC_SUPABASE_URL=https://TU-PROYECTO.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=TU-CLAVE-ANON
```

> Nunca uses la clave `service_role` en la app: esa clave es secreta y
> salta la seguridad. Solo la `anon` (pública).

## Desplegar en Vercel (gratis)

1. Sube este proyecto a GitHub (o impórtalo desde tu repositorio).
2. En https://vercel.com/new elige el repositorio → **Import**.
3. En **Environment Variables** agrega las dos variables de arriba
   (`NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY`).
4. Pulsa **Deploy**. Te dará una URL como
   `https://gastos-pareja.vercel.app` que pueden abrir los dos en el
   celular.
5. Para usarla como “app” en Android: abre la URL en Chrome → menú ⋮ →
   **Agregar a pantalla de inicio**.

Si no pones las variables, el despliegue igual funciona, pero en modo
demo (los datos no se comparten entre celulares).

## Estructura del proyecto

```
src/
  app/
    page.tsx        # Toda la interfaz (pestañas: Resumen, Agregar,
                    #   Movimientos, Presupuesto, Metas) + login
    layout.tsx      # Título, idioma es-MX y estilos base
  lib/
    types.ts        # Tipos, categorías y formato de pesos (MXN)
    supabase.ts     # Cliente de Supabase y detección de configuración
    store.ts        # Capa de datos: Supabase si está configurado,
                    #   localStorage si no (modo demo)
supabase/
  schema.sql        # Tablas + RLS (ejecutar en el SQL Editor)
```

## Notas

- El plan gratis de Supabase incluye 500 MB de base de datos y 50,000
  usuarios activos al mes; de sobra para un hogar. Ojo: un proyecto
  gratis se pausa si pasa 7 días sin actividad; se reactiva con un clic
  en el panel de Supabase.
- El plan Hobby de Vercel es gratis para uso personal.
- Los datos del modo demo viven solo en cada navegador; al conectar
  Supabase, los datos demo no se migran automáticamente: empieza de
  cero en la app conectada.
