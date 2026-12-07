# 01 — Architecture

These are the architecture rules for **ai-office**. Read this file before you add or change any code.
Coding style is in `02-coding-rules.md`, and the UI system is in `03-design-systems.md`.

> **Status:** ai-office is a **Next.js-only** app (Next 16.4, App Router, React 19.3). There is no separate backend: Next.js renders the UI **and** runs the server logic. There is **no database and no authentication yet** (§12 says what changes when they arrive).
>
> **This is not the Next.js in your training data.** Before writing code, read the matching guide in `node_modules/next/dist/docs/01-app/` (see `AGENTS.md`). The ones this file relies on most: `01-getting-started/08-caching.md`, `09-revalidating.md`, `07-mutating-data.md`, `15-route-handlers.md`, `02-guides/data-security.md`, `02-guides/server-actions.md`.
>
> `02-coding-rules.md` was carried over from an earlier project. Where it mentions FastAPI, the BFF, `bff.get`, JWT cookies or farm domains, **this file wins**.

---

## 1. Shape of the App

```
                    ┌──────────────────────── Next.js (one deployable) ────────────────────────┐
Browser ──HTTP────▶ │  proxy.ts (optional, optimistic only)                                    │
   ▲                │      │                                                                   │
   │   RSC payload  │      ▼                                                                   │
   └─────────────── │  app/ routes ── Server Components ──▶ data/ (DAL, server-only) ──▶ source │
                    │      │                                    ▲                              │
   form / button ──▶│  Server Actions ("use server") ── zod ────┘   updateTag / revalidateTag  │
                    │                                                                          │
   fetch / webhook ▶│  Route Handlers (app/api/**/route.ts): only for non-React callers        │
                    └──────────────────────────────────────────────────────────────────────────┘
```

- **One process, one origin.** The browser only ever talks to the Next.js app.
- **Reads** happen on the server, in Server Components, through the **Data Access Layer** (`data/`, §5).
- **Writes** go through **Server Actions**. A Server Action validates its input, calls the DAL, then invalidates the cache.
- **Route Handlers** are only for callers that aren't our React UI: webhooks, cron, file downloads, streaming responses, third-party clients. Our own UI never fetches our own Route Handlers to read data.
- A **"source"** is wherever data really lives: a third-party HTTP API, an AI provider, the filesystem, or an in-memory/mock store for now. Only `data/` knows which one. Swapping it for a database later changes `data/` and nothing above it.

## 2. Stack

| Concern | Choice | Installed |
|---|---|---|
| Framework | Next.js 16 App Router, React 19, TypeScript (strict) | ✅ |
| Bundler | Turbopack (default in `next dev` / `next build`) | ✅ |
| Styling | Tailwind CSS 4 via `@tailwindcss/turbopack` | ✅ |
| UI kit | **shadcn ecosystem only**: shadcn/ui (Radix + Tailwind), `sonner` toasts, `next-themes` | add on first use |
| Icons | `lucide-react` only | add on first use |
| Office art | PNG floor + PNG sprite sheets, animated with CSS. No canvas, no game engine (03 §10) | — |
| Validation | **zod**, on every boundary (§7) | add on first use |
| Forms | Server Action + `useActionState` for simple forms; `react-hook-form` + `zodResolver` (shadcn `Form`) for complex ones | add on first use |
| Server data | Server Components + DAL + `"use cache"` (§6). **No client data library by default** | — |
| Client data (only when needed) | TanStack Query, only for client-driven reads: polling, infinite scroll, optimistic lists | not planned |
| Client state | **zustand**, only for cross-component UI state (§8) | add on first use |
| HTTP (outbound) | native `fetch`, inside `data/` only. No Axios. | — |
| Database / ORM | **none yet** (§12) | — |
| Auth | **none yet** (§12) | — |

Not allowed: Redux, Axios, other component kits or icon sets, CSS-in-JS runtimes, game engines or canvas renderers (Pixi, Phaser) for now, and calling third-party APIs from the browser with a secret.

Install new packages with the version pinned to what `package.json` already uses for its siblings (e.g. `eslint-config-next` matches `next`).

## 3. Runtime Configuration (`next.config.ts`)

| Option | Value | What it means for code |
|---|---|---|
| `cacheComponents` | `true` | **Everything is dynamic unless you cache it.** Data is cached only with `"use cache"` + `cacheLife` (§6). Reading runtime data (`cookies()`, `headers()`, `searchParams`, `params`, `connection()`) or uncached I/O outside a `<Suspense>` boundary is a build error ("blocking route"). |
| `partialPrefetching` | `true` | `<Link>` prefetches each route's static **App Shell**. Keep shells static so navigation is instant. Use `prefetch={true}` only on links whose destination depends on URL data you want prefetched. |
| `experimental.agentFeedback` | `true` | `next dev` writes and restores the block in `AGENTS.md`. Commit that file; don't fight it. |
| `turbopack.rules["*.css"]` | Tailwind loader | Tailwind is compiled by Turbopack. There's no `postcss.config` to maintain. |

The old `fetch` cache options, `export const dynamic`, `export const revalidate` and `unstable_cache` belong to the **previous** caching model. Don't use them with Cache Components.

## 4. Folder Structure (layered, domain-based)

App code lives at the repo root (no `src/`). Routes are grouped by **domain**. A domain is a route segment or route group that owns its own layers.

```
ai-office/
├── app/
│   ├── layout.tsx                     # root: <html>, fonts, ThemeProvider, Toaster
│   ├── globals.css                    # Tailwind + design tokens (see 03)
│   ├── not-found.tsx                  # global 404
│   ├── global-error.tsx               # last-resort error UI (must render <html>)
│   ├── page.tsx                       # landing / home
│   │
│   ├── (app)/                         # route group: the main app shell (URL unaffected)
│   │   ├── layout.tsx                 # app shell: nav, header. Static, so it prerenders
│   │   ├── error.tsx                  # shell-level error boundary ("use client")
│   │   └── <domain>/                  # DOMAIN, e.g. a feature area of the office
│   │       ├── page.tsx               # Server Component, thin
│   │       ├── layout.tsx?            # only if the domain needs its own shell
│   │       ├── loading.tsx?           # skeleton for the whole segment
│   │       ├── error.tsx?             # domain error boundary
│   │       ├── [id]/page.tsx?         # detail route
│   │       ├── components/            # domain UI
│   │       ├── actions/               # Server Actions for this domain's writes
│   │       ├── data/                  # DAL for this domain (server-only)
│   │       ├── lib/                   # pure helpers: formatters, mappers, constants
│   │       └── types/                 # zod schemas + inferred types
│   │
│   └── api/                           # Route Handlers: non-React callers only (§5.4)
│       └── <name>/route.ts
│
├── components/                        # GLOBAL shared components (used by ≥ 2 domains)
│   ├── ui/                            # shadcn-generated primitives (don't hand-edit; see 03)
│   └── custom/                        # shared custom-<name>.tsx
├── data/                              # GLOBAL DAL modules used by ≥ 2 domains (server-only)
├── actions/                           # GLOBAL Server Actions used by ≥ 2 domains
├── lib/                               # GLOBAL helpers: env.ts, action-result.ts, utils.ts (cn)
├── types/                             # GLOBAL zod schemas + inferred types
├── hooks/                             # GLOBAL client hooks (use-mobile, use-debounce)
├── stores/                            # GLOBAL zustand UI stores
├── public/                            # static files served at /
│   └── assets/                        # office art (03 §10)
│       ├── floor/                     # one PNG per floor view
│       ├── avatars/                   # one sprite sheet per agent
│       └── objects/                   # sprite sheets for objects that change
└── proxy.ts                           # optional (Next 16 name for middleware); add only when needed
```

Domain folders have no `_` prefix (`components/`, `lib/`, not `_components/`, `_lib/`). A folder only becomes a route when it holds a `page.tsx` or `route.ts`, so never put either in these folders.

### Domain layers

| Folder / file | Holds | Rules |
|---|---|---|
| `page.tsx` | Route entry, a **Server Component**. Parses `params` / `searchParams` with zod, reads through `data/`, and composes `components/`. | Thin. No business logic. Uncached reads sit inside `<Suspense>`. |
| `layout.tsx` | Domain shell | Keep it static (no runtime data) so the App Shell prerenders. |
| `components/` | Domain UI | Server Components by default. `"use client"` only on interactive leaves. Uses `@/components/ui`. |
| `data/` | **Data Access Layer**: one `<resource>.ts` per resource, exporting a `<resource>Data` object of functions (`noteData.list(filters)`, `noteData.create(input)`). | `import "server-only"`. The **only** code that touches a source, `fetch`es an outside service or reads secrets from `env`. Parses what it reads with zod and returns **DTOs** (only the fields the UI needs). Owns the cache: `"use cache"`, `cacheLife`, `cacheTag`. |
| `actions/` | **Server Actions** (`"use server"`), one write per export | Validate with zod → call `data/` → `updateTag(...)` / `revalidateTag(...)` → return `ActionResult` (or `redirect`). Never touch a source directly. |
| `lib/` | Pure TS helpers | No I/O, no JSX (except table column defs). Safe on both server and client. |
| `types/` | zod schemas + `z.infer` types | The single source for form validation, action input and DTO shapes. |

### Dependency rules

- **Import direction:** `page/layout → components → (actions, lib) → data → types`.
- **Only server code imports `data/`:** `page.tsx`, `layout.tsx`, Server Components, `actions/` and `route.ts`. Client components never do. `server-only` turns a mistake into a build error.
- Client components may import **Server Actions** (that's how they call the server) and `lib/` / `types/`.
- **The "2 or more" rule:** code starts **inside its domain**. When a second domain needs it, move it to the global folder of the same layer (`data/`, `actions/`, `components/`, `lib/`, `types/`).
- A domain **never imports from another domain's folders**. Promote the shared thing first.
- Global folders never import from `app/`.

## 5. Data Flow

### 5.1 Reads: Server Component → DAL

```tsx
// app/(app)/notes/page.tsx
const NotesPage = async ({ searchParams }: PageProps<"/notes">) => (
  <>
    <NotesHeader />                                {/* static: part of the shell */}
    <Suspense fallback={<NotesListSkeleton />}>
      <NotesList searchParams={searchParams} />     {/* awaits inside the boundary */}
    </Suspense>
  </>
);
```

- Pass the `searchParams` / `params` **promise** down and `await` it inside the Suspense boundary, so the static parts of the page still prerender.
- The DAL decides what's cached (§6). Components don't.
- Pass **DTOs** to client components, never raw source objects. Give a client component's props only the fields it renders.
- Use the generated global helpers `PageProps<"/route">`, `LayoutProps<"/route">` and `RouteContext<"/route">` for typing. Don't hand-write `params` types.

### 5.2 Writes: Server Action → DAL → invalidate

```ts
// app/(app)/notes/actions/create-note.ts
"use server";

export const createNote = async (_prev: ActionResult, formData: FormData): Promise<ActionResult> => {
  const parsed = createNoteSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return actionError(parsed.error);
  await noteData.create(parsed.data);
  updateTag("notes");                        // read-your-own-writes
  return { ok: true, message: "Note saved" };
};
```

- A **Server Action is a public HTTP endpoint.** Anyone can call it with any payload, whether or not the UI shows the button. Validate everything, every time.
- Invalidate with **`updateTag(tag)`** when the user must see their own change at once (Server Actions only). Use **`revalidateTag(tag, "max")`** for background refresh, and in Route Handlers. Use `revalidatePath` only when no tag fits.
- `refresh()` re-renders the client router but does **not** clear tagged caches.
- Use `redirect()` after a create that navigates. Otherwise return an `ActionResult`.

**`ActionResult`** (`lib/action-result.ts`) is the only return shape for actions that don't redirect:

```ts
type ActionResult<T = void> =
  | { ok: true; message?: string; data?: T }
  | { ok: false; message: string; fieldErrors?: Record<string, string[]> };
```

Actions **don't throw for expected failures** (validation, not found, conflict, upstream 4xx). They return `ok: false`. Forms map `fieldErrors` onto fields and show `message` in a `sonner` toast. Only unexpected bugs throw, and the nearest `error.tsx` catches them.

### 5.3 Client interaction without a client data library

| Need | Pattern |
|---|---|
| Submit a form, show pending + errors | `<form action={action}>` + `useActionState` (+ `useFormStatus` in the submit button) |
| Instant feedback before the server answers | `useOptimistic` |
| Filters, tabs, pagination, search | **URL search params** (`useRouter` / `<Link>`). The page re-renders on the server. |
| Non-blocking server work started by a click | Call the action inside `startTransition` |
| Streamed text (e.g. an AI response) | A Route Handler that returns a `ReadableStream`, consumed by a client hook. Or the AI SDK's own transport once one is chosen. |

Reach for TanStack Query only when one of these truly fails (e.g. polling every few seconds). Write the reason in the domain's `lib/` README comment.

### 5.4 Route Handlers (`app/api/**/route.ts`)

Use one **only** for:
- webhooks and third-party callbacks,
- scheduled jobs (cron) and health checks,
- file downloads / generated files (CSV, PDF, images),
- streaming responses (SSE / `ReadableStream`) for things like AI output,
- a public API that outside clients consume.

Rules: validate the body, query and params with zod. Call the DAL, never the source directly. Return `Response.json(...)` with an explicit status. With Cache Components, a `GET` handler prerenders when it touches no runtime or uncached data, so add `"use cache"` in the DAL or read runtime data on purpose.

## 6. Caching & Rendering (Cache Components)

- **Server Components by default.** Add `"use client"` only on leaves that need state, effects, browser APIs or event handlers.
- **Default is dynamic.** Nothing is cached unless the DAL says so:
  ```ts
  const list = async (filters: NoteFilters) => {
    "use cache";
    cacheLife("minutes");
    cacheTag("notes");
    return noteListSchema.parse(await source.notes.list(filters));
  };
  ```
- Always pair `"use cache"` with an explicit **`cacheLife`** profile (`seconds`, `minutes`, `hours`, `days`, `weeks`, `max`, or a custom one in `next.config.ts`). A short-lived cache (`seconds`, or `expire` under 5 min) is left out of the prerender and becomes a dynamic hole.
- **Tag every cached read** with the resource name (`"notes"`) and, for details, the item (`"note:<id>"`), so writes can invalidate exactly what they changed.
- Arguments become part of the cache key. Pass plain serializable values (ids, filter objects), not class instances or functions.
- **Never** call `cookies()`, `headers()` or `connection()` inside a `"use cache"` scope. Read them outside and pass the values in as arguments.
- Every uncached or runtime read sits inside a `<Suspense>` with a skeleton that matches the final layout (see 03, States).
- Layouts and shells stay static, so partial prefetching makes navigation instant.
- Segment files: each domain adds `loading.tsx` / `error.tsx` where it needs them. The root has `not-found.tsx` and `global-error.tsx`.

## 7. Validation: zod on Every Boundary

| Boundary | Validated by |
|---|---|
| Form input (client) | `zodResolver(schema)` or the native constraints of the form, for UX only |
| Server Action input | the **same** schema, `schema.safeParse(...)` on the server (never trust the client) |
| `params` / `searchParams` | `schema.parse(await searchParams)` in `page.tsx` (with `.catch()` defaults for bad URLs) |
| Route Handler body / query | `schema.safeParse(...)` → `400` with field errors |
| Data from any source (3rd-party API, AI output, file, mock) | `schema.parse(...)` inside `data/` before it leaves the DAL |
| Env vars | `lib/env.ts` (below) |

Schemas live in the domain's `types/` (global `types/` once shared). Types come from them: `type Note = z.infer<typeof noteSchema>`. Don't write a duplicate interface by hand.

**Environment variables.** Next loads `.env`, `.env.local` and `.env.<mode>[.local]` from the repo root. `lib/env.ts` (`import "server-only"`) parses `process.env` with zod once and exports `env`.
- Code reads `env.X`, never `process.env.X`. Only `data/` / `data/` and `lib/` read secrets.
- `NEXT_PUBLIC_*` is **inlined into the browser bundle at build time**. Use it only for values that are truly public, and parse them in a separate `lib/public-env.ts`.
- `.env*` files are git-ignored. Document every key in `.env.example`.

## 8. State Ownership

| State | Owner |
|---|---|
| Server data (anything from a source) | **The server**: the DAL plus the Next.js cache. Client components get it as props. |
| URL-worthy UI state (filters, page, tab, selected item, date range) | URL search params |
| Form state | `useActionState` (simple) or `react-hook-form` (complex) |
| Pending / optimistic UI | `useFormStatus`, `useTransition`, `useOptimistic` |
| Cross-component UI-only state (sidebar open, command palette, panel sizes) | zustand store in `stores/` (or the domain's `lib/` if only one domain uses it) |
| Local UI state | `useState` |

- zustand never holds server data, secrets or anything another user could see.
- Use `persist` only for harmless preferences (sidebar collapsed, theme). Guard it against hydration mismatch.

## 9. Security Baseline (applies even without auth)

- Anything that touches a source, a secret or `env` imports **`"server-only"`**. Anything that must run on the client imports **`"client-only"`**.
- The DAL returns **DTOs**. Never pass a whole upstream object to a client component. Its props are serialized into the page.
- Every Server Action and Route Handler **validates input** and treats the caller as anonymous and hostile.
- Server Actions get Next.js's built-in **Origin vs Host check** (CSRF). Behind a proxy or CDN, set `serverActions.allowedOrigins` rather than turning checks off.
- When self-hosting more than one instance, set a stable **`NEXT_SERVER_ACTIONS_ENCRYPTION_KEY`**.
- Never interpolate user input into URLs, shell commands, file paths or prompts sent to an AI model without validating or escaping it first.
- AI / third-party output is **untrusted input**: parse it with zod before you render it or act on it.

## 10. Errors & Loading

| Situation | Handling |
|---|---|
| Expected failure in an action (validation, conflict, upstream 4xx) | `ActionResult { ok: false }` → field errors + toast |
| Expected "not there" on a read | `notFound()` → nearest `not-found.tsx` |
| Unexpected error while rendering a segment | nearest `error.tsx` (`"use client"`, plain cause + **Try again** via `reset`) |
| Error in the root layout | `app/global-error.tsx` |
| Slow read | `<Suspense>` skeleton (local) or `loading.tsx` (whole segment) |
| Upstream timeout | `data/` wraps `fetch` with `AbortSignal.timeout(10_000)` and turns the failure into a typed error the caller can map |

Log server errors once, at the DAL or action boundary. Don't log and rethrow at every layer.

## 11. Proxy (`proxy.ts`)

Not needed yet. Add it only for request-level work that must run before routing: redirects, rewrites, setting headers, or (later) an **optimistic** session-cookie check. Keep it cheap. Never do data access or real authorization in it. Its `matcher` should skip `_next/`, `api/` (unless needed) and static files.

## 12. Deferred Decisions

These are not chosen yet. When one is, update this file **first**, then the code.

| Decision | When it lands, change… |
|---|---|
| **Database / ORM** | Only `data/` and `data/` learn about the client (`data/db.ts`, server-only). Schemas stay zod-first (generate zod from the ORM schema, or the reverse). Add migrations + seed scripts to `package.json`. Nothing above the DAL changes. |
| **Authentication** | Add `data/auth.ts` with `getCurrentUser = cache(async () => …)` (one session read per request). Authorize **inside every DAL function and Server Action**, because render-time hiding is not a security boundary. Optionally add an optimistic cookie check in `proxy.ts`. Session reads sit in `<Suspense>` (Cache Components). Keep sessions in httpOnly cookies, never in `localStorage`. |
| **AI provider / SDK** | Wrap it in `data/ai.ts` (server-only, key from `env`). Streaming goes through a Route Handler or the SDK's server transport. Parse structured outputs with zod. |
| **Hosting** | Vercel, or self-host with `output: "standalone"`. Self-host needs `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` and a shared cache handler if it runs more than one instance. |

## 13. Checklist: Adding a Domain

1. Create `app/(app)/<domain>/page.tsx` and only the folders you need (`types/`, `data/`, `actions/`, `components/`, `lib/`).
2. Write the zod schemas in `types/` first, then infer the types.
3. Write the DAL in `data/`: `import "server-only"`, parse with zod, return DTOs, and add `"use cache"` + `cacheLife` + `cacheTag` where the data can be cached.
4. Writes: one Server Action per write in `actions/`: validate → DAL → `updateTag` → `ActionResult`.
5. Page: parse `searchParams` / `params`, put uncached reads in `<Suspense>` with a skeleton, keep the layout static.
6. Build the UI from `03-design-systems.md` (shadcn parts, `custom-` components, lucide icons) and design every state (loading, empty, error, success).
7. Add `loading.tsx` / `error.tsx` if the domain needs them, and add the domain to the nav.
8. Run `npm run lint` and `npm run build`. The build catches blocking routes and `server-only` leaks.
9. Promote anything a second domain needs to the global folder.
