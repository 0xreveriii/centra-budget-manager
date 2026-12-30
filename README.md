# Centra Budget Manager

A full-stack personal finance app that helps users track wallets, transactions, and savings goals in one place—with an AI assistant (Kwarta AI) that answers questions using their real financial data.

**[🔗 Live Demo](https://centra-budget.vercel.app/)** | **[📂 Repository](https://github.com/0xreveriii/centra-budget-manager)**

---

## 🚀 The Core Problem & Solution

* **The Problem:** Most people juggle spending across multiple wallets and accounts, but typical spreadsheets or generic budgeting apps make it hard to see balances, history, and progress toward goals in one coherent view—let alone get actionable advice without manually exporting data.
* **The Solution:** Centra Budget Manager centralizes wallets, transactions, and savings goals on a live dashboard, secures each user's data with Neon Auth, and powers **Kwarta AI**—a chat assistant that reads the user's actual transactions, wallets, and goals to deliver contextual financial guidance.

---

## 🛠️ Tech Stack

| Category | Technologies Used |
| :--- | :--- |
| **Frontend** | React 19, TypeScript, Vite 6, Tailwind CSS v4, React Router v7 |
| **UI Components** | Radix UI dialogs and labels, Lucide React, shared React components |
| **State Management** | Zustand v5 (client UI state + persistence), TanStack Query v5 (server state & caching) |
| **AI Chat** | `react-markdown` + `remark-gfm` (Markdown rendering), DeepSeek streaming |
| **Backend** | Vercel Serverless Functions (Node.js) with TypeScript |
| **Database** | PostgreSQL on Neon, `@neondatabase/serverless` |
| **Authentication** | Neon Auth (Better Auth), `@neondatabase/auth`, JWT verification with `jose` |
| **AI** | DeepSeek API (`deepseek-chat`, server-side SSE streaming) |
| **Deployment** | Vercel (frontend + API), Neon (database + auth) |

---

## ✨ Key Features & Engineering Highlights

* **Neon Auth integration:** Email/password sign-up, Google OAuth, password reset flows, and JWT-based API protection—with local `accounts` profiles auto-linked to Neon Auth identities on first login.
* **Financial dashboard:** Real-time overview of wallet balances, recent transactions, and savings goal progress in a responsive React SPA.
* **Multi-wallet transactions:** Income, expense, and transfer operations with balance calculations derived from transaction history. Full search, type filter, wallet filter, and pagination managed via Zustand.
* **Savings goals** show how much came from each wallet. A deposit reduces the available wallet balance and increases goal progress without counting as an expense. Removing a goal releases linked deposits to their original wallets. Earlier manual savings have no source wallet and never affect wallet balances.
* **Kwarta AI:** Server-side SSE streaming chat that injects the user's real-time transactions, wallets, and goals into the system prompt. Supports inline chart tags (`[CHART:INCOME]`, `[CHART:EXPENSE]`) that the frontend renders as visual summaries. Responses are persisted to `ai_chats` and rendered with full Markdown (lists, bold, tables) via `react-markdown`.
* **Dark / Light mode:** Persistent theme toggle powered by Zustand (`centra-ui` key in `localStorage`), toggling `dark` class on `<html>` and swapping favicons at runtime.
* **Settings** include theme and contrast preferences, currency display, CSV export, legal pages, and a confirmation step for deleting Centra data. Deleting this data can leave the Neon Auth identity in place.
* **Input validation layer:** All API routes validate request bodies against Zod schemas (`api/schemas.ts`) through a shared `parseBody` helper (`api/validate.ts`), returning structured 400 errors on bad input.
* **Dedicated auth pages:** Custom `/forgot-password` and `/reset-password` flows styled via `AuthPageShell`, matching the landing page experience. Neon Auth email links redirect back to the app and are intercepted by `ResetTokenRedirect`.

---

## 🧠 Technical Challenges & Learnings

### Challenge: Google OAuth & SPA routing on Vercel

* **The Issue:** After Google sign-in, users were redirected to `/dashboard` but hit Vercel 404s or bounced back to the landing page. The Neon Auth SDK only exchanges the OAuth `session_verifier` on `getSession()`, not on `token()`. Combined with `cleanUrls: true` in `vercel.json`, the SPA fallback rewrite pointed to the wrong destination and sub-routes never loaded the React app.
* **The Fix:** Switched token retrieval to `getSession()` first (so the verifier is exchanged), corrected the Vercel rewrite to `/index` for `cleanUrls`, added public routes for auth pages, and verified Neon JWTs against the auth host **origin** (not the full `/neondb/auth` path). OAuth callbacks now land on `/`, restore the session, and route authenticated users to the dashboard reliably.

### Challenge: Stale sessions & false "logged in" state

* **The Issue:** Logout did not always clear Neon Auth cookies, so "Continue with Google" could skip the provider and send users straight to the dashboard. Stale tokens in `localStorage` also allowed redirects before a valid user profile existed.
* **The fix** clears the previous session before sign-in and registration. Protected pages open only after the app obtains an access token and loads the corresponding Centra profile.

### Challenge: Zustand UI state persistence & hydration

* **The Issue:** Theme preference and sidebar state needed to survive hard refreshes without a flash of wrong theme (FOWT). Naively reading from `localStorage` in `useEffect` caused a visible flash.
* **The fix** uses Zustand to persist the theme, contrast, currency symbol preference, and sidebar state under `centra-ui`. The `theme-init.js` script applies the saved theme and contrast before React starts.

---

## 🗄️ Database Architecture

Neon hosts both application data (`public` schema) and auth data (`neon_auth` schema). App profiles in `accounts` are linked to Neon Auth users via `neon_auth_id`.

```text
  [ neon_auth.users_sync ] 1 ── links ── 0..1 [ accounts ]
                                                    │
                    ┌───────────────────────────────┼───────────────────────────────┐
                    │                               │                               │
                    ▼                               ▼                               ▼
              [ wallets ]                   [ transactions ]                  [ goals ]
                    │                               │                               │
                    └──────── wallet_id ────────────┘                               │
                                                                                      ▼
                                                                            [ goal_contributions ]

  [ accounts ] 1 ── * [ ai_chats ]   ← Kwarta AI conversation history
```

| Table | Purpose |
| :--- | :--- |
| `accounts` | User profile (username, email, avatar, bio, phone, `neon_auth_id`) |
| `wallets` | Cash / bank / e-wallet accounts with computed balances |
| `transactions` | Income, expenses and transfers. A nullable `savings_goal_id` links a deposit to its goal. |
| `goals` | Savings targets with category, priority, status, and metadata |
| `goal_contributions` | Contribution amounts and optional notes per goal |
| `monthly_budgets` | Category spending limits for each month |
| `recurring_bills` | Reminder schedules and payment versions |
| `ai_chats` | Persisted Kwarta AI messages per user |
| `neon_auth.*` | Managed by Neon Auth (users, sessions, OAuth) |

---

## ⚙️ Local Development

1. **Clone the repository**
   ```bash
   git clone https://github.com/0xreveriii/centra-budget-manager.git
   cd centra-budget-manager
   ```

2. **Install dependencies**
   ```bash
   npm install
   npm install --prefix frontend
   ```

3. **Configure environment variables** (root `.env`, used by Vite and Vercel dev)
   ```env
   DATABASE_URL=postgresql://...
   VITE_NEON_AUTH_URL=https://<your-branch>.neonauth.../neondb/auth
   VITE_PRIVACY_CONTACT=privacy@example.com
   NEON_JWKS_URL=https://<your-branch>.neonauth.../neondb/auth/.well-known/jwks.json
   NEON_AUTH_ISSUER=https://<your-branch>.neonauth.../neondb/auth
   DEEPSEEK_API_KEY=your_deepseek_key
   RATE_LIMIT_HASH_SALT=generate-a-long-random-secret
   CHAT_RATE_LIMIT_MAX_REQUESTS=20
   CHAT_RATE_LIMIT_WINDOW_SECONDS=60
   CHAT_PROVIDER_DAILY_QUOTA=50
   AUTH_LOGIN_RATE_LIMIT_MAX=10
   AUTH_LOGIN_RATE_LIMIT_WINDOW_SECONDS=600
   AUTH_RESET_RATE_LIMIT_MAX=5
   AUTH_RESET_RATE_LIMIT_WINDOW_SECONDS=3600
   ```

   `VITE_PRIVACY_CONTACT` must be a monitored private address belonging to the deployment owner. Do not accept real user data in production until it is configured.

   Rate limits use Postgres-backed counters so they apply across Vercel instances. Login and password-reset guards are keyed by a one-way HMAC of the client IP. Set `RATE_LIMIT_HASH_SALT` to a private random value; `DATABASE_URL` is used only as a fallback. These app-side guards complement any Neon or edge-provider protections because direct requests to the configured Neon Auth URL do not pass through `/api/auth-guard`.

4. **Run locally**
   ```bash
   npm run dev
   ```

   This starts the Vite frontend. To run the app through Vercel's local runtime, including local serverless functions, use `npm run vercel-dev`.

5. **Run the API validation and frontend checks** with Node.js 24 from the repository root.
   ```bash
   node --test tests/*.test.mjs
   npm test --prefix frontend
   npm run lint --prefix frontend
   ```

6. **Production build**
   ```bash
   npm run build
   ```

### Neon Auth setup (production)

* Add your app URL to **Neon Console → Auth → Configuration → Domains** (e.g. `https://centra-budget.vercel.app`, no trailing slash).
* Replace shared Google OAuth keys with your own Client ID/Secret before going live.
* Password reset emails redirect to `/reset-password` on your app domain.

---

## 📁 Project Structure

```text
centra-budget-manager/
├── api/                    # Vercel handlers, authentication, validation and database access
├── server/                 # Shared HTTP types and wallet balance queries
├── tests/                  # API request validation tests
├── frontend/
│   ├── public/             # Files served directly by Vite
│   ├── scripts/            # Node tests and favicon generation
│   └── src/
│       ├── assets/         # Artwork and source images for the favicon generator
│       ├── components/     # Layout, dialogs, summaries and reusable controls
│       ├── context/        # Neon Auth session and Centra profile
│       ├── hooks/          # TanStack Query hooks and currency formatting
│       ├── lib/            # API client, budget sync, planning, receipts and wallet activity
│       ├── pages/          # Public pages and signed-in routes
│       └── stores/         # UI preferences and transaction filters
├── public/                 # Generated production build
└── vercel.json             # SPA rewrites, API routing and cache headers
```

---

## License

This project is licensed under the MIT License.
