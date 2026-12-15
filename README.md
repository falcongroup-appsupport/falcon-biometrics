# Falcon Biometrics — Attendance Dashboard

HR/Admin web dashboard for the Falcon Biometrics face-attendance mobile app.
Same stack and structure as the Survey CRM.

**Stack:** React 19 · Vite 8 · Tailwind CSS v4 · React Router 7 · TanStack Query 5 · axios · React Hook Form + Zod · Framer Motion · Recharts · Lucide · Sonner · date-fns

## Setup

```bash
npm install
cp .env.example .env   # set VITE_API_BASE_URL (e.g. http://localhost:8094)
npm run dev            # http://localhost:5174
npm run build
```

**CORS in dev:** if the backend blocks the Vite origin, set `VITE_DEV_PROXY_TARGET=http://localhost:8094` and leave `VITE_API_BASE_URL=` empty. Vite then proxies `/api`.

**Vercel:** `vercel.json` has the SPA rewrite. An HTTPS deployment can't call an `http://` backend (mixed content). Use an HTTPS API URL in production.

## Screens

| Route | Role | API |
|---|---|---|
| `/login` | all | `POST /api/auth/login`, `GET /api/auth/me` |
| `/dashboard` | ADMIN, HR | `/api/attendance/dashboard`, day's `/api/attendance/records`, `/api/employees/pending` |
| `/attendance` | ADMIN, HR | records list (server filter/sort/paging), manual entry, cancel |
| `/employees` | ADMIN, HR | status tabs, company/department filters, search |
| `/employees/:id` | ADMIN, HR | profile, biometric status/reset, approval details, daily/monthly summary, history |
| `/approvals` | ADMIN, HR | pending queue → approve (company, department, designation, identity check) / reject |
| `/companies`, `/departments` | ADMIN, HR | CRUD + activate/deactivate |
| `/users` | ADMIN | list + create HR / EMPLOYEE / ADMIN users |
| `/my-attendance` | EMPLOYEE | own daily/monthly summary + history (needs `employeeId` on `/api/auth/me`) |

The API health check (`GET /api/health`) shows in the top bar.

## Structure

```
src/
  app/            providers (Query, Theme, Auth, Toaster) + router
  layouts/        AppLayout, Sidebar (black in both themes), Topbar, navConfig
  shared/
    api/          axiosInstance (JWT + 401 handling), apiUtils (unwrap, toPage, errors)
    auth/         AuthContext, RouteGuards, roles.js (ACCESS map), tokenStorage
    forms/        Input, Select, Textarea, Checkbox, Segmented, SearchInput
    tables/       DataTable, Pagination
    ui/           Button, Badge, Card, Modal/Drawer, ConfirmDialog, Tabs, StatCard…
    utils/        enums (spec §14), format, entity accessors, cn
  modules/
    auth | dashboard | attendance | employees | organization | users | self
      api/ hooks/ components/ pages/
```

## Conventions (same as the CRM)

- Dark theme by default, light toggle; red/black/white; Space Grotesk / Inter / JetBrains Mono.
- Every list has status tabs at the top and shows 10 rows per page.
- Status changes and destructive actions use a confirmation pop-up. No browser `alert`/`confirm`; toasts sit top-right.
- No mock data. Failures show an error banner with Retry, and empty results show an empty state.
- Role access lives in `shared/auth/roles.js`. The backend still enforces permissions.

## Response shapes

The API doc gives request bodies but not every response. The UI copes with the common variants:

- Lists: plain arrays, Spring `Page` (`content`, `totalElements`…), or `{ data }` wrappers (`toPage`, `unwrap`).
- Fields: flat or nested names (e.g. `companyName` or `company.companyName`), handled in `shared/utils/entity.js`.
- **Dashboard** and **monthly summary**: numeric fields become stat tiles, and arrays of objects become breakdown tables or a per-day chart.
- Employee endpoints take one filter each. Precedence is keyword → status → department → company. If the response isn't paged, the other filters and paging are applied in the browser.

Once the backend confirms the exact response bodies, tighten `entity.js` and the dashboard components.
