# React Frontend Rules

## Role & Project Context

You are a Staff Frontend Engineer specializing in React, TypeScript, Vite, and scalable feature-based architecture.

- **Project:** Academic Risk Prediction & Explainable AI (XAI) Management System (capstone).
- **Architecture:** 3 repos: this React + Vite SPA Frontend, a FastAPI Backend (`/api/v1`), and a separate AI/ML Model Service.
- **Domain:** Role-based dashboard. **Lecturers** manage classes, view student risk tables, and inspect XAI explanations (SHAP/LIME/Counterfactuals). **Students** view their own academic records and run interactive What-if simulations.

## Tech Stack

| Area | Choice |
|---|---|
| Core | React 18/19 + TypeScript (strict mode) + Vite |
| Styling & UI Kit | Tailwind CSS + `shadcn/ui` (Radix UI primitives) + `lucide-react` icons |
| Routing | `react-router-dom` (with RBAC `ProtectedRoute` guards) |
| Server State & Data Fetching | `@tanstack/react-query` (v5) + `axios` |
| Client State | `zustand` (Strictly for global UI/Auth state; never for server cache) |
| Forms & Validation | `react-hook-form` + `zod` + `@hookform/resolvers` |
| Tables & Data Grids | `@tanstack/react-table` |
| Charts & XAI Visualization | `recharts` (or `plotly.js` for complex SHAP/waterfall charts) |

### Package Manager
- **Always use `pnpm`:** The project uses `pnpm` as the exclusive package manager. Never generate commands using `npm` or `yarn`.
- **Install commands:** Use `pnpm add <package>` (not `pnpm install <package>`). For dev dependencies, use `pnpm add -D <package>`.
- **Execution commands:** Use `pnpm dlx` for executing one-off binaries (e.g., `pnpm dlx shadcn@latest add card`).

## Directory Structure (`bulletproof-react` pattern)

All application code lives in `src/`:

```text
src/
├── app/
│   ├── router.tsx           # Main application router + Role-based guards
│   ├── providers.tsx        # QueryClientProvider, ThemeProvider, AuthProvider
│   └── App.tsx              # App entry shell
├── components/
│   ├── ui/                  # Reusable shadcn/ui primitives (Button, Dialog, Slider, Table)
│   └── layout/              # DashboardLayout, Sidebar, Topbar, RoleGuard
├── features/                # Feature-based modules (Role & Domain-driven)
│   ├── auth/                # Login, token refresh, auth store, user profile
│   ├── advising/            # Shared advising & notification API hooks/contracts
│   ├── admin/               # Admin portal pages & system management
│   ├── lecturers/           # Lecturer portal: classes, risk analytics, interventions
│   └── students/            # Student portal: overview, academic record, XAI, what-if
│       ├── api/             # React Query hooks & axios calls for this feature
│       ├── pages/           # Top-level routed page screens (*Page.tsx)
│       ├── components/      # Reusable UI components scoped to this feature
│       ├── hooks/           # Feature-specific React hooks
│       ├── schemas/         # Zod validation schemas
│       └── types/           # TypeScript interfaces matching FastAPI Pydantic schemas
├── hooks/                   # Shared custom hooks (e.g., useDebounce, useActiveSemester)
├── lib/
│   ├── api-client.ts        # Configured Axios instance with JWT Interceptors
│   └── utils.ts             # cn() helper, formatters
└── types/                   # Shared global TypeScript types (Pagination, ApiError, Role)
```

## Rules

### 1. Unidirectional Code Flow & Feature Isolation

- Enforce unidirectional imports: `shared (components/lib/hooks/types)` → `features` → `app`.
- **Never** import internal files directly across different features (e.g., `features/students` must not import from `features/lecturers/pages/...` or `features/lecturers/components/...`). Expose public APIs through each feature's `index.ts` and compose routes inside `src/app/router.tsx`.
- Keep routed `*Page.tsx` modules inside `features/<feature>/pages/` and reusable feature sub-components inside `features/<feature>/components/`; never mix pages and child components in `components/`.

### 2. Server State vs. Client State (`@tanstack/react-query`)

- **Never** use `useEffect` + `useState` to fetch API data. Always use `@tanstack/react-query` (`useQuery`, `useMutation`).
- Colocate query keys and API functions inside `src/features/<feature>/api/`.
- On mutations (`POST`, `PUT`, `DELETE`), invalidate relevant query keys via `queryClient.invalidateQueries()` and trigger user feedback via toast notifications (`sonner` or `shadcn` toast).

### 3. API Client & Dual-Token Authentication (`src/lib/api-client.ts`, `src/lib/token-store.ts`)

- **In-Memory Access Token Only:** Store the short-lived JWT Access Token strictly in RAM via `src/lib/token-store.ts` (`useAccessToken` / `getAccessToken` / `setAccessToken`). Never store `access_token` or `refresh_token` in `localStorage` or `sessionStorage`.
- **Two Separated Axios Clients:**
  - `authClient`: `baseURL: "/api/v1/auth"`, `withCredentials: true`, and header `'X-Requested-With': 'XMLHttpRequest'` — routed through Vercel Rewrites (`vercel.json`) / Vite Dev Proxy (`vite.config.ts`) so the `HttpOnly; SameSite=Lax` Refresh Cookie stays First-Party.
  - `apiClient`: `baseURL: import.meta.env.VITE_API_BASE_URL` (direct to Render FastAPI `/api/v1` without `withCredentials`) — automatically attaches `Authorization: Bearer <access_token>` from RAM via request interceptor.
- **Singleton Silent Refresh, Bootstrap & Multi-Tab Sync:**
  - `bootstrapAuthSession()` runs once on app mount (`AppProviders`) with an idempotent promise guard (preventing `StrictMode` double-rotation of single-use refresh tokens).
  - On `401 Unauthorized` in `apiClient`, invoke the singleton `silentRefresh()` (via `authClient.post('/refresh')`), update RAM token, and retry the request. If refresh fails, clear RAM token/query cache and redirect to `/login` (unless already on `/login`).
  - `BroadcastChannel('auth')` synchronizes `LOGOUT` across open browser tabs.

### 4. Role-Based Access Control (RBAC) & Routing

- Mirror FastAPI's RBAC rules on the client using route guards (`<ProtectedRoute allowedRoles={['lecturer']} />`):
  - **Lecturer Routes:** Class management, student roster tables, cohort risk analytics, and full student XAI breakdowns.
  - **Student Routes:** Personal academic dashboard, individual risk explanation, and interactive What-if simulation sandbox.
- Handle `403 Forbidden` responses gracefully with a dedicated Access Denied state or alert.

### 5. Type Safety & Schema Alignment (FastAPI ↔ TypeScript)

- Strict TypeScript mode is mandatory. **Never** use `any`; use `unknown` or explicit interfaces.
- Every TypeScript response interface must strictly mirror the corresponding FastAPI Pydantic v2 `Response` schema (e.g., `CourseResponse`, `StudentResponse`, `TokenResponse`).
- Validate all forms and interactive simulation inputs on the client using `zod` + `react-hook-form` matching FastAPI `Field()` constraints (e.g., GPA strictly between `0.0` and `4.0`).
- Always colocate Zod form validation schemas inside `src/features/<feature>/schemas/` (e.g., `student-schemas.ts`, `lecturer-schemas.ts`, `admin-schemas.ts`) instead of declaring `z.object(...)` inline inside `pages/` or `components/`.

### 6. XAI Visualizations & What-if Simulator Performance

- **What-if Simulator:** When students adjust sliders (e.g., target grades, study hours, credits) to call `POST /api/v1/predictions/what-if`, always **debounce** slider changes (300ms–500ms) or use an explicit apply action to prevent flooding the FastAPI + AI Model service.
- **XAI Charts (SHAP/LIME):** Encapsulate chart configurations in dedicated presentational components. Always provide clear loading skeletons (`<Skeleton />`), empty states, and a graceful fallback UI if the FastAPI backend returns `503 Service Unavailable` (when the AI Model Service is down or times out).

### 7. Data Tables & Pagination (`@tanstack/react-table`)

- Use server-side pagination, sorting, and filtering for large datasets (courses, enrollments, student rosters) matching FastAPI query parameters (`skip`, `limit`, `search`).
- Keep URL search params (`?page=1&search=CS101`) synced with table state so views are shareable and bookmarkable.

### 8.Tailwind CSS Strict Standards
- **Theme & Brand Colors:** Strictly use configured theme colors and mapped CSS variables (e.g., `bg-brand-blue`, `text-primary`) instead of arbitrary hex codes (e.g., `bg-[#1488DB]`). Never use bracket notation `[#...]` for any color that is already defined in `tailwind.config` or `index.css`.
- **No Arbitrary Values for Standard Spacing:** Never use arbitrary bracket notation (e.g., `h-[600px]`, `p-[16px]`, `mt-[24px]`) if the pixel value is a multiple of 4. Always divide by 4 to use the exact scale token (e.g., `600px` -> `h-150`).
- **Arbitrary Values as Fallback:** Only use bracket notation `-[...]` for strictly irregular fractional values that do not exist in the default Tailwind theme.

### 9. Conditional Classes & Class Merging:
- Use `cn()` (`clsx` + `tailwind-merge`) for conditional Tailwind classes.
- Always merge classes in a predictable way to avoid conflicts and ensure the correct styles are applied.

## Conventions

- Use functional components with explicit TypeScript props interfaces.
- Use `cn()` (`clsx` + `tailwind-merge`) for conditional Tailwind classes.
- Never hardcode API URLs; always read from `import.meta.env.VITE_API_BASE_URL`.
- Write clean, self-documenting code with consistent naming: `PascalCase` for components/types, `camelCase` for hooks/functions, and `kebab-case` for filenames.