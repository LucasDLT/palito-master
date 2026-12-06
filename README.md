# 🍦 PalitoMaster — Control de Helados de Palito

App web mobile-first para vender helados de palito, controlar partidas (lotes) y
stock con reparto **FIFO**, seguir ganancias, estadísticas y reinversión, y cerrar
períodos sin perder historial.

Funciona sin configurar nada (modo demo en memoria) y usa Firebase cuando hay
credenciales: Auth con Google o email/contraseña y datos aislados por usuario en
Firestore.

## ✨ Funcionalidades

### Punto de venta

- **Venta múltiple**: botón rápido `Vender +1` y selector con `−` / `+`, input de
  cantidad y chips `1 · 5 · 10`. Las ventas nunca superan el stock real.
- **Stock por partidas**: el remanente se vende primero y cuenta para la partida
  anterior. Si el remanente se agota, la siguiente partida entra en curso sola y
  se avisa con un modal.
- **Partida en espera**: al agregar stock mientras queda remanente, la nueva
  partida queda `en_espera` hasta que la anterior llegue a cero.
- **Una venta = un evento**: si cruza dos partidas, se registra una sola venta con
  asignaciones internas por partida (cantidad, costo unitario y ganancia).
- **Alertas de reposición**: aviso visual con umbral configurable y botón para
  ingresar una nueva partida.

### Resumen y estadísticas (Hoy / Semana / Mes)

- KPIs de unidades, facturación, costo, ganancia/ticket promedio y margen.
- **Qué se vendió**: ranking por unidades, ingresos o ganancia, con destacado del
  más vendido y detalle de cada operación (cantidad, total, ganancia y partidas
  cruzadas).
- **Gráficos circulares (donuts, Recharts)**: mix Agua vs. Crema y participación
  por sabor (top 5 + otros).
- **Reinversión**: ganancia acumulada total y vista por partida (incluida la que
  está en curso), recuperación de la inversión, capacidad de recompra y alertas.
- **Partidas y lotes**: tabla/cards con estado, remanente, inversión, porcentaje
  recuperado y ganancia atribuida.
- **Períodos cerrados**: historial archivado con detalle por helado.
- **Historial de eventos**: partidas agregadas, agotadas, activadas y cierres.

### Cierre y contadores

- **Cierre general**: archiva las ventas abiertas en un período histórico,
  reinicia contadores y conserva stock y partidas activas. Pide escribir
  `REINICIAR` para confirmar.
- **Reinicio por helado**: archiva solo las ventas de ese sabor y reinicia su
  contador, con confirmación.
- La reinversión total sigue incluyendo las ventas archivadas.

### Cuentas y modos

- **Google** y **email/contraseña** (registro, login y recuperación de
  contraseña).
- **Email sin verificar** o **invitado**: se puede ver y operar en memoria con
  datos de ejemplo, pero **no se guarda** hasta verificar la cuenta (o iniciar
  sesión, en el caso del invitado).
- Al iniciar sesión o verificar el email, la app **ofrece importar** los cambios
  hechos en la sesión invitada.
- Cada usuario ve solo sus datos (`ownerId`), aplicado también en las reglas de
  Firestore (`email_verified` + dueño).

### Diseño

- Mobile-first y responsive, con modales y avisos propios (nunca `alert`/`confirm`).
- Moneda **ARS**, zona horaria **Argentina** y semana que empieza el **lunes**.
- Widget de clima actual ([Open-Meteo](https://open-meteo.com/), sin API key).

## 🧱 Stack

- [Next.js 16](https://nextjs.org/) (App Router, TypeScript, Turbopack)
- [Tailwind CSS](https://tailwindcss.com/)
- [Firebase](https://firebase.google.com/) (Auth + Firestore)
- [Recharts](https://recharts.org/) para los donuts
- [Lucide](https://lucide.dev/) para iconografía
- [Open-Meteo](https://open-meteo.com/) para el clima

## 🚀 Ejecutar en local

```bash
npm install
npm run dev
```

Abrí [http://localhost:3000](http://localhost:3000).

Sin credenciales de Firebase la app arranca en **modo demo**: datos de ejemplo en
memoria, sin `localStorage`, ideal para probar todo el flujo de ventas, partidas y
cierre de período.

## 🔥 Configurar Firebase (recomendado)

1. Creá un proyecto en la [consola de Firebase](https://console.firebase.google.com/).
2. Habilitá **Authentication** con los proveedores **Google** y
   **Correo electrónico/contraseña**.
3. Habilitá **Firestore Database**.
4. En *Configuración del proyecto → Tus apps → Web*, copiá las credenciales.
5. Creá `.env.local` a partir de `.env.example`:

```bash
cp .env.example .env.local
```

```env
NEXT_PUBLIC_FIREBASE_API_KEY=...
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=...
NEXT_PUBLIC_FIREBASE_PROJECT_ID=...
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=...
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=...
NEXT_PUBLIC_FIREBASE_APP_ID=...
```

6. Publicá las reglas de `firestore.rules`:

```bash
firebase deploy --only firestore:rules
```

Las reglas permiten lectura/escritura solo al dueño del documento y con email
verificado. Las cuentas de Google ya vienen verificadas.

## ▲ Desplegar en Vercel

1. Subí el proyecto a un repositorio de GitHub.
2. En [vercel.com/new](https://vercel.com/new), importá el repositorio.
3. Agregá las variables `NEXT_PUBLIC_FIREBASE_*` en *Environment Variables*.
4. Deploy. Cada push a `main` redeploya solo.

Desde la CLI:

```bash
npx vercel        # preview
npx vercel --prod # producción
```

En Firebase, agregá el dominio de Vercel en *Authentication → Settings → Authorized
domains*.

## 🗂️ Modelo de datos

```text
Producto (helado)
  └── Partidas (lotes, FIFO por fecha de ingreso)
        └── Ventas (con asignaciones por partida)
```

- `Helado`: precios, colores, emoji, umbral de alerta, stock y contador de ventas.
- `Partida`: `cantidadInicial`, `cantidadRemanente`, `costoUnitario`,
  `costoTotal`, `estado` (`en_venta` | `en_espera` | `agotada`).
- `Venta`: `cantidad`, `precioUnitario`, `total`, `costoTotal`, `ganancia`,
  `asignaciones[]` y `periodoId` (null mientras está abierta).
- `Periodo`: snapshot archivado al cerrar (totales + detalle por helado).
- `Evento`: bitácora de partidas y cierres.

## 📁 Estructura

```text
src/
├── app/
│   ├── layout.tsx        # Metadatos, viewport y providers
│   ├── page.tsx          # Pantalla principal (POS + resumen)
│   ├── providers.tsx     # AuthProvider + AppStoreProvider
│   └── globals.css       # Tailwind
├── components/
│   ├── ui.tsx                 # Modal, Botón, ConfirmDialog, toasts, KPIs
│   ├── Header.tsx             # Barra superior y sesión
│   ├── AuthModal.tsx          # Login, registro y recuperación
│   ├── AuthBanner.tsx         # Avisos de invitado / sin verificar
│   ├── ImportSessionModal.tsx # Importar cambios de invitado
│   ├── HeladoCard.tsx         # POS y venta múltiple
│   ├── CrearHeladoModal.tsx   # Alta de helado
│   ├── AgregarPartidaModal.tsx# Alta de partida
│   ├── AvisoPartidaModal.tsx  # Remanente / activación / agotado
│   ├── ResumenVentas.tsx      # Reportes, cierre y contadores
│   ├── resumen/               # Donuts, ranking, reinversión, partidas, historial
│   └── ...
├── lib/
│   ├── firebase.ts    # Inicialización condicional de Firebase
│   ├── auth.tsx       # AuthProvider y helpers de autenticación
│   ├── app-store.tsx  # Datos, FIFO, transacciones, invitado e importación
│   ├── analytics.ts   # Agregados por venta/helado/partida
│   ├── demo.ts        # Datos de ejemplo deterministas
│   ├── format.ts      # ARS, fechas, períodos (semana desde lunes)
│   └── hooks.ts       # useNow, useMounted
└── types/
    └── index.ts       # Contratos de datos
```

## 🧪 Scripts

| Comando         | Descripción                   |
| --------------- | ----------------------------- |
| `npm run dev`   | Servidor de desarrollo        |
| `npm run build` | Build de producción           |
| `npm start`     | Servir el build de producción |
| `npm run lint`  | Ejecutar ESLint               |
