# Academic Risk Prediction & XAI Management System (Aurora Portal)

Frontend Single Page Application (SPA) for the **Academic Risk Prediction & Explainable AI (XAI) Management System (Aurora)**, built with React 19, TypeScript (Strict Mode), Vite 8, Tailwind CSS v4, Base UI (`shadcn`), and Lucide Icons.

> Additional project documentation: [`DESIGN.md`](DESIGN.md) · [`PRODUCT.md`](PRODUCT.md) · [`API_SPECIFICATION.md`](API_SPECIFICATION.md) · [`.agents/rules/react_frontend_rules.md`](.agents/rules/react_frontend_rules.md)

---

## Tech Stack

| Category | Technology |
|---|---|
| **Core Framework** | React 19 + TypeScript (~6.0, Strict Mode) + Vite 8 |
| **Package Manager** | `pnpm` |
| **Styling & Design System** | Tailwind CSS v4 (`@tailwindcss/vite`) + Base UI (`@base-ui/react`) + `shadcn` + Geist Variable Font |
| **Icons** | `lucide-react` |
| **Routing & Navigation** | `react-router-dom` (v7) with Role-Based Access Control (RBAC) |
| **Server State & Data Fetching** | `@tanstack/react-query` (v5) + `axios` |
| **Data Grids** | `@tanstack/react-table` |
| **Client State** | `zustand` |
| **Forms & Validation** | `react-hook-form` + `zod` + `@hookform/resolvers` |
| **Notifications & Toasts** | `sonner` |
| **Charts & Visualizations** | Custom SVG GPA Spline Curves & `recharts` |
| **Linter & Type Checking** | `oxlint` + `tsc` |

---

## Key Features & Portal Modules

### 1. Authentication & Security (`src/features/auth`, `src/lib/token-store.ts`)
- **In-Memory Access Token + First-Party `HttpOnly` Refresh Cookie**: Login (`POST /api/v1/auth/login`) stores the short-lived `access_token` strictly in RAM (`token-store.ts`, never `localStorage`/`sessionStorage`), while the `refresh_token` lives in a browser-managed `HttpOnly; Secure; SameSite=Lax` cookie scoped to `/api/v1/auth`.
- **Same-Origin Auth Proxy + CSRF Protection**: `/api/v1/auth/*` is proxied through the Frontend origin via [`vercel.json`](vercel.json) (production) and [`vite.config.ts`](vite.config.ts) (local dev) with `withCredentials: true` and `X-Requested-With: XMLHttpRequest`, while heavy ML/AI endpoints call `VITE_API_BASE_URL` directly via `apiClient` using the in-memory Bearer token.
- **Singleton Silent Refresh & Multi-Tab Logout**: `bootstrapAuthSession()` restores sessions across page reloads (`F5`) using an idempotent singleton promise compatible with React 19 `StrictMode`, automatic `401` retry swaps expired tokens silently, and `BroadcastChannel('auth')` synchronizes logout across tabs.
- **Role-Based Access Control (RBAC)**: `<ProtectedRoute />` and `<GuestRoute />` guards separating `student`, `lecturer`, and `admin` portals, with an Access Denied fallback (`/403`).

### 2. Student Academic Portal (`/student/*`)
- **Adaptive Layout (`StudentLayout`)**: Collapsible desktop sidebar / mobile drawer, active semester indicator, unread advising notification bell (`NotificationBell`), and graduation-aware navigation (`useStudentGraduationStatus` prevents UI flashes via `isGraduationResolved`).
- **Academic Overview (`/student/overview`)**:
  - Top KPI cards (Cumulative GPA, Accumulated Credits, Current Term / Graduation Status).
  - Flattened 3-pillar graduation readiness summary (Academic Credits/GPA, English Proficiency, and Social Work / CTXH days with 12-day KLTN and 15-day graduation milestones).
  - Custom SVG GPA progression spline chart and active semester course list.
- **Academic Record & Curriculum (`/student/record`)**:
  - **Semester Transcript tab**: Chronological (newest-to-oldest) collapsible semester blocks with search and status filters (`ALL`, `PASSED`, `ENROLLED`, `FAILED`).
  - **Curriculum Progress tab (`CurriculumProgressTab`)**: Knowledge-block progress tracking, prerequisite/corequisite inspector, and cohort curriculum switcher.
- **Course Outcome Prediction & XAI (`/student/simulation`, `/student/prediction`)**:
  - On-demand single-course risk & grade prediction (`POST /api/v1/predictions/course`).
  - Evidence-backed, plain-Vietnamese factor explanations (`src/lib/shap-features.ts` filters out static metadata and presents human-readable evidence pills).
  - Interactive counterfactual recourse simulator (`CounterfactualRecourseCard`) and 13-scenario pedagogical advice + on-demand Gemini AI coaching (`PedagogicalAdviceCard`).
- **Graduation Trajectory Planner (`/student/what-if`)**:
  - **Tab 1 — "Gợi ý cho tôi"**: Natural-language goal selector with smart target-tier defaults, realistic semester bounds (`minRealisticSemesters`..`maxRealisticSemesters` derived from remaining credits), and automated retake recommendations (`POST /api/v1/predictions/student/what-if/recommend`).
  - **Tab 2 — "Tự thử nghiệm"**: Interactive graduation sandbox (`POST /api/v1/predictions/student/what-if`) with course retake picker, expected remaining GPA presets, Scenario A snapshot comparison, ML capacity band visualization, and 5% retake regulation guard.
- **Academic Advising Hub (`/student/advising`, redirect from `/student/alerts`)**:
  - Course lecturer & Faculty Advising Office directory, real-time messaging feed, quick support requests, office-hours/online appointment booking, and action-plan task checklist.
- **Graduated Student Mode**:
  - `useStudentGraduationStatus` + `GraduatedFeatureNotice` close active-student-only features (`/student/simulation`, `/student/what-if`, online course advising) and disable unnecessary queries/polling, while hiding active-only sidebar items (`Dự báo XAI`, `Lộ trình Tốt nghiệp`) and `NotificationBell` and keeping **Hồ sơ học tập**, **Cài đặt**, and **Cố vấn & Hướng dẫn** (read-only Faculty/Academic Office contact directory) accessible.
- **Profile & Settings (`/student/settings`)**: Read-only academic profile, account display name & password update (Zod-validated via `student-schemas.ts`), and graduation readiness snapshot.

### 3. Lecturer Portal (`/lecturer/*`)
- **Lecturer Layout (`LecturerLayout`)**: Collapsible sidebar with active class count, unread advising badge, 3-level breadcrumbs for class detail pages, and `NotificationBell`.
- **Teaching Dashboard (`/lecturer/dashboard`)**:
  - Aggregated cross-class KPIs (total students, high/medium/low risk counts, predicted average score/GPA with midterm heuristic fallback if AI service is offline).
  - Recharts stacked risk distribution by class, aggregated predicted letter-grade distribution, active classes summary, and Early Risk Radar.
- **3-Tier Class Management & Analytics (`/lecturer/classes` & `/lecturer/classes/:classId`)**:
  - **Tier 1 — Class List (`/lecturer/classes`)**: Searchable assigned class cards with lightweight batch risk signals (`include_shap=false`) and direct shortcuts to class detail or grades (plus backward-compatible redirect from `?classId=...`).
  - **Tier 2 — 3-Tab Class Detail (`/lecturer/classes/:classId`)**:
    - Header with back link, flattened 1-row KPI summary strip, and `?tab=overview|students|grades` URL sync.
    - **Overview & AI Analytics (`ClassOverviewTab`, default)**: Predicted grade distribution chart, filtered class-level risk drivers, and shortcut to high-risk students.
    - **Students & Risk (`ClassStudentsXaiTab`)**: Full-width sortable `@tanstack/react-table` with dynamic process score columns driven by `courseAssessment`, mutually exclusive risk filters (`ALL`, `HIGH`, `MEDIUM`, `LOW`), and search.
    - **Grades & Weights (`ClassGradesTab`)**: Course assessment weight breakdown (`Quiz`, `Lab`, `BTL`, `Giữa kỳ`, `Cuối kỳ`) and independent searchable grade roster.
  - **Tier 3 — Student XAI Drawer (`StudentXaiSheet`)**:
    - Slide-over `Sheet` with `Prev` / `Next` navigation across the filtered student list, assessment-filtered recorded marks, evidence-backed factor breakdowns without technical SHAP jargon, and direct link to `/lecturer/alerts`.
- **Advising & Interventions (`/lecturer/alerts`)**:
  - Unified workspace to filter at-risk students across classes, send direct messages, confirm/cancel or proactively schedule advising appointments, and assign/track action-plan tasks.
- **Lecturer Settings (`/lecturer/settings`)**: Profile update (`name`, `title`, `departments`) and password change validated via `lecturer-schemas.ts`.

### 4. Admin Portal (`/admin/*`)
- **Admin Layout (`AdminLayout`)**: Sidebar navigation for system management and monitoring.
- **System Overview (`/admin/dashboard`)**: Exact system entity counts (`GET /api/v1/admins/stats`), role distribution, and AI model service health monitor (`GET /api/v1/predictions/health`).
- **User Management (`/admin/users`)**: Searchable/filterable user directory with create, edit, and delete modals validated by `admin-schemas.ts` (including Student, Lecturer, and Admin profile creation).
- **Semester & Withdraw Deadline Management (`/admin/semesters`)**: Create, edit, activate active semester, delete semesters, and configure course withdrawal deadlines.
- **Academic Catalog & Curriculum (`/admin/academics`)**: Manage courses, semester academic classes, and inspect curriculum structures & knowledge blocks.

---

## Application Route Map

| Path | Access / Role | Component | Description |
|---|---|---|---|
| `/` | Public | `RootRedirect` | Redirects authenticated users to their role portal (`ROLE_DEFAULT_REDIRECT`), or to `/login` |
| `/login` | Guest Only | `LoginForm` | User authentication with email and password |
| `/student` | `student` | Redirect | Redirects to `/student/overview` |
| `/student/overview` | `student` | `StudentOverviewPage` | Student dashboard, 3-pillar graduation readiness, GPA trend chart, active courses |
| `/student/record` | `student` | `StudentAcademicRecordPage` | Chronological semester transcript & Curriculum progress/prerequisite inspector |
| `/student/simulation` | `student` | `StudentSimulationPage` | Current-term course outcome prediction, XAI factors, counterfactuals & Gemini advice |
| `/student/prediction` | `student` | `StudentSimulationPage` | Alias route for course outcome prediction |
| `/student/what-if` | `student` | `StudentWhatIfPage` | 2-tab Graduation Trajectory planner ("Gợi ý cho tôi" & "Tự thử nghiệm") |
| `/student/advising` | `student` | `StudentAdvisingPage` | Academic advising hub (chat, appointment booking, action plans; contact view for graduates) |
| `/student/alerts` | `student` | Redirect | Redirects to `/student/advising` |
| `/student/settings` | `student` | `StudentSettingsPage` | Student academic profile and account/password settings |
| `/lecturer` | `lecturer` | Redirect | Redirects to `/lecturer/dashboard` |
| `/lecturer/dashboard` | `lecturer` | `LecturerDashboardPage` | Cross-class KPIs, risk/grade distributions, and Early Risk Radar |
| `/lecturer/classes` | `lecturer` | `LecturerClassesPage` | Assigned classes grid with quick risk indicators |
| `/lecturer/classes/:classId` | `lecturer` | `LecturerClassDetailPage` | 3-tab class detail (`overview`, `students`, `grades`) + `StudentXaiSheet` drawer |
| `/lecturer/alerts` | `lecturer` | `LecturerInterventionsPage` | Student intervention workspace (messages, bookings, action plans) |
| `/lecturer/settings` | `lecturer` | `LecturerSettingsPage` | Lecturer profile and account settings |
| `/admin` | `admin` | Redirect | Redirects to `/admin/dashboard` |
| `/admin/dashboard` | `admin` | `AdminDashboardPage` | System statistics and AI model health monitor |
| `/admin/users` | `admin` | `AdminUsersPage` | User & role profile management |
| `/admin/semesters` | `admin` | `AdminSemestersPage` | Semester lifecycle & withdrawal deadline configuration |
| `/admin/academics` | `admin` | `AdminAcademicsPage` | Courses, classes, and curriculum management |
| `/403` | Public | Error View | Access Denied view when a user lacks required role permissions |

---

## Backend API Integration

The frontend communicates with the FastAPI backend via [`src/lib/api-client.ts`](src/lib/api-client.ts) (`VITE_API_BASE_URL`, defaulting to `http://localhost:8000/api/v1`):

| Domain | Endpoints Used |
|---|---|
| **Auth** | `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`, `POST /auth/logout-all`, `GET /users/me` |
| **Students** | `GET /students/{id}`, `GET /students/{id}/summary`, `GET /students/{id}/current`, `GET /enrollments/students/{id}` |
| **Lecturers** | `GET /lecturers/{id}`, `PUT /lecturers/{id}`, `GET /lecturers/{id}/current`, `GET /enrollments/classes/{class_id}` |
| **Courses & Curriculums** | `GET /courses/`, `GET /courses/{code}`, `GET /courses/{code}/assessment`, `GET /curriculums/`, `GET /curriculums/{id}` |
| **AI Predictions & What-If** | `GET /predictions/health`, `GET /predictions/students/{id}`, `POST /predictions/course`, `POST /predictions/course/counterfactual`, `POST /predictions/course/advise-ai`, `GET /predictions/classes/{class_id}`, `GET /predictions/students/{id}/what-if/context`, `POST /predictions/student/what-if`, `POST /predictions/student/what-if/recommend` |
| **Advising & Notifications** | `GET /advising/unread-count`, `GET /advising/notifications`, `POST /advising/read-all`, `GET /advising/sessions`, `POST /advising/sessions`, `POST /advising/sessions/{id}/read`, messages, appointments & tasks endpoints |
| **Admin** | `GET /admins/stats`, `/users/`, `/semesters/`, `/courses/`, `/classes/`, `/curriculums/` |

For full request/response contracts, see [`API_SPECIFICATION.md`](API_SPECIFICATION.md).

---

## Project Structure

```text
frontend/
├── public/                              # Static assets
├── src/
│   ├── app/                             # Application shell, routing, and providers
│   │   ├── App.tsx                      # Root shell composing providers and router
│   │   ├── providers.tsx                # TanStack Query, Sonner Toaster, Devtools
│   │   └── router.tsx                   # Route definitions & RBAC navigation
│   ├── components/
│   │   ├── layout/                      # AdminLayout, LecturerLayout, StudentLayout, NotificationBell, ProtectedRoute
│   │   └── ui/                          # Base UI / shadcn primitives (avatar, badge, button, card, checkbox, collapsible, dropdown-menu, input, label, popover, progress, select, sheet, skeleton, slider, sonner, tabs, tooltip)
│   ├── features/                        # Role & domain-based feature modules
│   │   ├── admin/                       # api/, pages/, schemas/, index.ts
│   │   ├── advising/                    # api/advising-api.ts (shared messaging, appointments, tasks, notifications)
│   │   ├── auth/                        # api/, components/LoginForm.tsx, schemas/, types/, index.ts
│   │   ├── lecturers/                   # api/, pages/, components/, schemas/, types/, index.ts
│   │   └── students/                    # api/, pages/, components/, hooks/, schemas/, index.ts
│   ├── hooks/                           # Shared custom hooks (use-active-semester.ts)
│   ├── lib/                             # api-client.ts, token-store.ts, format.ts, grade-scale.ts, shap-features.ts, utils.ts
│   ├── types/                           # Shared TypeScript contracts (advising.ts, api.ts, index.ts)
│   ├── index.css                        # Tailwind CSS v4 styling entrypoint & theme tokens
│   └── main.tsx                         # Application bootstrap
├── .agents/rules/                       # Coding & architectural rules (react_frontend_rules.md)
├── API_SPECIFICATION.md                 # Backend FastAPI endpoint contracts
├── DESIGN.md                            # UI/UX design system ("The Academic Ledger")
├── PRODUCT.md                           # Product specification
├── .env.example                         # Environment variables template
├── .env.development                     # Local development environment configuration
├── .oxlintrc.json                       # Oxlint configuration
├── components.json                      # shadcn / Base UI component configuration
├── package.json                         # Dependencies and scripts
├── pnpm-lock.yaml                       # Locked dependencies
├── vercel.json                          # Vercel auth proxy (/api/v1/auth/:path*) & SPA rewrites
└── vite.config.ts                       # Vite configuration (@/* alias, Tailwind v4 plugin & auth dev proxy)
```

---

## Getting Started

### Prerequisites

- **Node.js**: `v20.x` or `v24.x`
- **pnpm**: `v10.x` or newer (`corepack enable pnpm`)

### 1. Install Dependencies

```bash
pnpm install
```

### 2. Configure Environment Variables

Create `.env.development` (or `.env.local` for local overrides) matching your backend address:

```bash
cp .env.example .env.development
```

Ensure `VITE_API_BASE_URL` points to your active FastAPI backend:

```env
VITE_API_BASE_URL=http://localhost:8000/api/v1
```

### 3. Start the Development Server

```bash
pnpm run dev
```

Open your browser at `http://localhost:5173`.

---

## Available Scripts

| Command | Description |
|---|---|
| `pnpm run dev` | Starts Vite local development server with hot-module replacement |
| `pnpm run build` | Runs TypeScript build check (`tsc -b`) and bundles for production |
| `pnpm run preview` | Previews the production build locally |
| `pnpm run lint` | Runs `oxlint` across the codebase |
| `pnpm exec tsc --noEmit` | Runs strict TypeScript verification without emitting output files |

---

## Coding Standards & Conventions

- **Feature Organization**: Top-level routed screens (`*Page.tsx`) live in `src/features/<feature>/pages/`, reusable sub-components in `src/features/<feature>/components/`, Zod form schemas in `src/features/<feature>/schemas/`, and TanStack Query hooks in `src/features/<feature>/api/`.
- **Conditional Classes**: Always use [`cn()`](src/lib/utils.ts) (`clsx` + `tailwind-merge`) for conditional Tailwind CSS classes; follow theme tokens from `index.css` / `DESIGN.md`.
- **Strict TypeScript**: Never use `any`; keep interfaces aligned with [`src/types/api.ts`](src/types/api.ts) and [`src/types/advising.ts`](src/types/advising.ts).
- **Clean Linting**: Codebase maintains **0 errors and 0 warnings** under `oxlint` and `tsc --noEmit`.
