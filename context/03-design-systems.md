# 03 — Design System & UI/UX Guidelines

Follow this file whenever you design, build or review a page or a component. Structure is in `01-architecture.md`, and coding style is in `02-coding-rules.md`.

- **The tokens in `app/globals.css` are the source of truth** for color and fonts. If this file and `globals.css` disagree, fix this file.
- **Laws are heuristics, not specifications.** Use them to find likely problems and to explain decisions. Real user evidence wins when it disagrees with a heuristic.
- **Breaking a rule on purpose?** Say which rule and why in the PR description, or in a one-line *why* comment (02 §8).

---

## 1. Workflow (every screen or component)

1. **User and goal.** Who is using it, and what task are they finishing? What is the **single primary action**? What do they expect from similar apps?
2. **Structure.** Apply the decision rules (§4).
3. **Every state.** Design all the states in §13.
4. **Validate.** Run the review checklist (§15).
5. **Document.** Note any intentional rule break and what it traded away.

## 2. Principles

1. **shadcn/ui first.** A `custom-` component exists **only** where shadcn has nothing that fits, and it's **built from shadcn parts** where they exist.
2. **lucide-react only** for icons. A status icon always sits next to a word, never alone.
3. **Color is never the only cue.** Status uses shape + word, with color third.
4. **One primary action per view.** Things that need the human come first, then live activity, then settings.
5. **Nothing floats over the content** the user is reading or acting on.
6. **The system absorbs complexity.** The agents do the work, and the human confirms.
7. **Tokens only.** No raw hex, no palette classes, no arbitrary sizes.

## 3. UX Laws

| Law | Rule |
|---|---|
| **Hick's**: more choices, slower decisions | One primary action per view. Show the common filters, and put advanced ones in a Popover. Long flows are steps, not one long form. |
| **Miller's**: a few chunks fit in working memory | Groups and visible options start at 5–7. Past that, group them under headings. |
| **Tesler's**: complexity can only be moved | Prefill and use smart defaults. The user can still edit before confirming. |
| **Fitts'**: bigger and closer is faster | Primary actions are **44 px** tall. Keep destructive actions away from the primary one. |
| **Doherty**: productivity drops past ~400 ms | Acknowledge within **100 ms**, show a skeleton past **400 ms**, and show progress past **3 s** (§4). |
| **Jakob's**: users expect familiar patterns | The logo goes home. Esc/✕ closes dialogs and sheets. Search sits at the top of lists. Keep standard shadcn behavior. |
| **Serial Position**: first and last are remembered | The most important nav item is first. In tables, the identifying column is first and row actions are last. |
| **Von Restorff**: the different item is remembered | Only the primary action uses solid `--primary`, with at most two per view. Destructive actions never use the accent. |
| **Goal Gradient / Zeigarnik** | Multi-step flows show "Step X of Y". Unfinished work shows where to continue. |
| **Peak-End**: judged by the peak and the end | Success states feel finished and offer the next step. Error recovery always offers an action. |
| **Postel's**: liberal in, strict out | Trim whitespace and accept loose input. Show consistent formats (dates, times, units). |
| **Gestalt** | Spacing between groups is 2–3× the spacing within a group (§8). The same thing always looks the same. Don't nest cards in cards. |

**Nielsen's heuristics, in short:** always show system status · use the user's words, not internal names · offer Undo, Cancel and Back · stay consistent · prevent errors before they happen · show options instead of asking the user to remember · keep shortcuts out of the default view · remove what doesn't serve the task · errors say the cause, the fix and the action · help appears at the point of need.

## 4. Decision Rules

**Navigation**
- Primary nav has about 5–7 items. Past 7, group with dividers.
- In-page navigation uses Tabs for 3–5 views.

**Forms**
- Up to ~5 fields: one page. 6–12: one page with labeled sections. 13 or more, or fields that depend on earlier answers: **multi-step** with progress, keeping earlier input when going back.
- Every input has a **visible label**. A placeholder is not a label.
- Validate on **blur or submit**, then re-validate on change once a field has an error.
- Use the correct `type`, `inputMode` and `autocomplete`.
- The submit button shows a pending state and is disabled against double submit.

**Response time**

| Operation | Target | Pattern |
|---|---|---|
| Click/tap acknowledgement | < 100 ms | Pressed/active state |
| Navigation or data fetch | < 400 ms, or show a placeholder | `loading.tsx` / `<Suspense>` skeleton |
| Submit | < 1 s | Button pending + disabled, label says what's happening ("Saving…") |
| > 3 s or bulk work | n/a | Determinate progress, and cancel where possible |

Use optimistic UI only when the action almost always succeeds **and** can be rolled back. On failure, revert and say so. **Never show success before the server confirms.**

**Data display**
- Tables show **5–7 default columns**. The identifying column is on the left and row actions on the right.
- Tables of 5+ columns show as **cards below 1024 px**.
- **No horizontal page scroll, ever.** Every grid declares its columns (`grid-cols-1` / `grid-cols-[minmax(0,1fr)_auto]`, never a bare `grid`), and flex children that hold long rows get `min-w-0`.

**Mobile**
- Frequent actions sit within thumb reach.
- Use full-width primary buttons, stacked forms and **16 px inputs** (`text-base md:text-sm`) so iOS doesn't zoom.

## 5. Accessibility Baseline (WCAG 2.2 AA)

- **Target size:** at least **24×24 px**. Touch-primary controls are **44×44 px** (`min-h-11`), with at least 8 px between them.
- **Contrast:** text **4.5:1**; large text, UI components and focus rings **3:1**.
- **Keyboard:** everything works by keyboard, in a logical order, with a visible focus ring (`--ring`, set globally in `globals.css`). Hover behavior also happens on focus.
- Semantic HTML before ARIA. Every input has a label. Errors link with `aria-describedby`.
- Status always has text or a shape, not only color. Decorative glyphs are `aria-hidden`.
- Tooltips work on hover **and** focus, and never hold essential information.
- Respect `prefers-reduced-motion` (`motion-reduce:transition-none`).
- No drag-only interactions. Every drag has a click/tap alternative.
- Live updates don't announce every tick, only changes that matter.

## 6. Color

One dark theme for now. A light theme isn't planned; if it's added, put it in `globals.css` and check AA in both.

| Token | Value | Use |
|---|---|---|
| `--background` | `#181a22` | page ground |
| `--foreground` | `#e6e0d4` | text |
| `--card` | `#232631` | surfaces, the active row |
| `--muted-foreground` | `#a69d94` | secondary text |
| `--border` | `#3a3e4c` | dividers, pressed state |
| `--primary` / `--ring` | `#8fc3df` | primary action, active item, focus ring |
| `--primary-foreground` | `#10202b` | text on primary |
| `--status-working` | `#76c493` | an agent is working |
| `--status-waiting` | `#e2b45c` | an agent is waiting for the human |

- Add a token in `globals.css` (`:root` + `@theme inline`) **before** you use a new color. Check its contrast when you add it.
- Severity tokens (`--destructive`, `--warning`, `--info`) don't exist yet. Add them on first use.
- Components use semantic classes only (`bg-primary`, `text-muted-foreground`, `bg-status-working`).

## 7. Typography

Two fonts, loaded once with `next/font` in `app/layout.tsx`:

| Font | Class | Use |
|---|---|---|
| **Pixelify Sans** | `font-display` | page and section titles, agent names |
| **Atkinson Hyperlegible Next** | `font-sans` (default) | everything else |

| Role | Classes |
|---|---|
| Page title (`h1`) | `font-display text-3xl` |
| Section title (`h2`) | `font-display text-xl` |
| Item name | `font-display text-lg` |
| Body | `text-sm` (inputs `text-base md:text-sm`) |
| Muted / status line | `text-sm text-muted-foreground` |

- Sizes are Tailwind steps only. **No arbitrary sizes.**
- The pixel font is for short labels. Never set a sentence or a paragraph in it.
- Numbers that change or line up use `tabular-nums`.

## 8. Space, Shape, Motion

| Concern | Rule |
|---|---|
| Space scale | `4 · 8 · 12 · 16 · 20 · 24 · 32 · 48` px |
| Grouping | within a group 8–16, between groups 24–32 |
| Control height | **44** default (`min-h-11`), **36** compact (hit area still ≥ 24) |
| Page gutters | `px-4 md:px-8`. Pages fill the width between the gutters. |
| Shape | Square corners and hard offset shadows, to match the pixel look. Don't mix in rounded cards. |
| Motion | **160–240 ms**, on `transform` / `opacity` / color only, with `motion-reduce:` respected |

## 9. Icons: lucide-react

- **2 px stroke**, **18 px** in controls and **15 px** in small buttons. Import by name.
- One icon per meaning. Icon-only buttons need an `aria-label` and a tooltip.

## 10. Office Art

The office is pixel art underneath, with React on top. The art is a picture; anything you click or read is HTML.

| Layer | Format | How |
|---|---|---|
| Floor, walls, furniture | PNG | One image per view in `public/assets/floor/`, shown with `image-rendering: pixelated` so it stays sharp when scaled. |
| Avatars | PNG sprite sheet | One walk sheet per team member in `public/assets/avatars/sheets/` (`t01.png` to `t17.png`): 32×32 frames. Rows 0–3 walk: 4 frames side by side, one row per direction (down, left, right, up). Rows 4–5 sit: one column per direction, row 5 with the upper body 1 px lower so seated people bob. A 32×32 face in `portraits/` for lists and panels. |
| Objects that change (screens, alarm light, door) | PNG sprite sheet | One sheet per object in `public/assets/objects/`, placed like an avatar. Furniture that never changes stays in the floor image. |
| Plates, status, roster, panels | React + Tailwind + shadcn | Real buttons and text placed over the image. |
| Icons | lucide-react | §9 |

- **No pixel art as SVG.** An SVG traced pixel by pixel is a bitmap in a slow, heavy format. Export PNG. SVG is only for real vector shapes.
- **No words in the art.** Names, statuses and labels are HTML, so they stay readable, translatable and accessible.
- **Changing values on an in-world object** (a score, the time, the date) are sprite frames, not HTML text: vector text on pixel art blurs and breaks the look. The object carries the real value in its `aria-label`.
- **Lettering on a slanted face leans with it**, column by column, like the floor's COFFEE sign, so each line runs straight along the face. Don't step upright glyphs up the slope: the line reads as a staircase.
- **Lettering people need to read is bold.** At the whole-floor size one art pixel is under one screen pixel, so 1 px strokes vanish. Use 2 px strokes and glyphs at least 6×10 (the wall clocks and calendars).
- **Nothing blinks.** A blink that runs past 5 s needs a pause control (WCAG 2.2.2), so live objects show change by their values changing.
- **Positions are percents of the image**, kept in `office/lib/floor-plan.ts`, so seats stay on their desks at any size.
- **Every frame on a sheet is the same size**, and every agent uses the same frame size.
- **Avatars are decorative** (`aria-hidden`). The plate carries the name and status, with the glyph and word (§5). The art never carries status alone.
- **Sprite loops are the one exception to §8 motion.** They may loop, but under `prefers-reduced-motion` they stop on the first frame.
- **No canvas or game engine** (Pixi, Phaser) for now. Reconsider only when many avatars move freely at once, and even then the plates and panels stay HTML.

## 11. Components

- **Where they live:** a component starts in its domain's `components/` folder. When a second domain needs it, move it to `components/custom/` (01 §4). shadcn primitives live in `components/ui/` and aren't hand-edited.
- **Naming:** anything that isn't a shadcn primitive is `custom-<name>.tsx`, exporting `Custom<Name>`.
- **Same thing, same component.** Before you write a new one, check whether one already does the job.

Current components (`app/(app)/office/components/`):

| Component | What it is |
|---|---|
| `custom-office-view` | The office page's client root: a full-window map with the title (top left), the area buttons (top right) and zoom (bottom left) floating over its empty corners |
| `custom-area-picker` / `custom-area-hotspots` | Where to look. Click an area or a thing in it (cafeteria tables, coffee counter, PS5 corner, arcade, pool tables, dart board, smoking room, courts…) to zoom in; it outlines on hover. Things live in `lib/floor-sets.ts`, footprints read off the floor image. On the whole floor the picker lists the areas. Inside an area the map fills the window, so the picker shrinks to a trail back out (Whole floor › area › thing) and a "Things here" button that opens the list of things; the list closes once one is picked, so it covers the map only while choosing. Escape closes the list first, then steps back out: thing → area → whole floor. |
| `custom-office-floor` | The floor image with an agent plate at each seat. Crops to the workspace on phones. |
| `custom-agent-plate` | An agent's name tag on the floor. A button; highlights on hover, focus and selection. |
| `custom-office-crowd` | The 17 team avatars walking the floor. Each picks a random activity (work, coffee, eating, pickleball, PS5, billiards, table tennis, darts, arcade, smoking, lounge), walks there by the corridor and stays a while. In the cafeteria and the rest area they walk round the furniture, on the walkable grid in `lib/office-walkable.ts` (generated from the floor art: regenerate it when the art changes); the office keeps its desk aisles. Seated people sit on the real chairs, stools, sofas and poufs (the gaming room included) measured in `lib/office-seats.ts`; chair backs, sofa backs, armchairs, poufs, the counter and desk edges in front of them come from `public/assets/objects/seat-occluders.png`. A seated person is drawn on the cushion; furniture covers them only where it really stands in front (a desk, table or counter top over the legs, an office chair back), never a sofa or armchair back, or they look like they sit on the floor behind it. Desks face along the diagonal. Glass walls (`lib/office-walls.ts`) are laid back over the crowd see-through, so people behind glass show through it; the SOC office glass front is drawn there because the art has none. Sliding glass doors (`lib/office-doors.ts`) open as someone nears. On a smoke break people hold a cigarette and puff smoke (`lib/office-smoking.ts`). After the coffee machine people carry a takeaway cup (`public/assets/objects/coffee-cup.png`, `lib/office-coffee.ts`) to a desk, a rest-area seat or a cafeteria seat, near someone about half the time. At a desk, table or counter they put it down and pick it up now and then to sip; elsewhere they hold it and lift it. Thin steam rises from the lid except while sipping. Where a cup stands on each table is read off the floor art in `lib/office-life.ts` (re-measure when the floor art changes). Two people with cups chat about coffee. On the courts people play real pickleball (`lib/office-pickleball.ts`): never alone, 1v1 or 2v2, with an underhand cross-court serve, the two-bounce rule, no volleys in the kitchen, lets, side-out scoring to 11 won by 2. Players run to where the ball will be and wait for it. Paddles are mint for the west team and blue for the east. The ball never leaves the court lines. People near each other chat (`lib/office-chat.ts`): at most 3 conversations at once, one line at a time in a square paper bubble with a stepped tail over the speaker's head, about what they are doing (alerts at the desks, coffee, lunch, games); anyone standing turns to face the person they talk to. Body font, since the lines are sentences. The last call ("Net", "Side out", "Need a player") shows over the net post. At the dart board on the rest-area back wall (`lib/office-darts.ts`) two people play 301: three darts a turn, each scored where it lands on a real board, exact zero to win, a bust resets the turn. Never alone. The thrower walks up to pull the darts out after each turn. The walnut cabinet, the chalk scores and the stuck darts are drawn in pixels on one canvas, redrawn only when they change. Calls ("Treble 20!", "Bust!", "Game shot!") go in the speech bubble. The layer is isolated so it never covers the map controls. Both seat files are generated from the floor image, so regenerate them when the floor art changes. Decorative: hidden from screen readers, clicks pass through. Spots and routes live in `lib/office-life.ts`. |
| `custom-agent-roster` | The agent list, grouped by role. The same selection as the floor. Off the page for now. |
| `custom-office-object` | One object's art placed on the floor at the floor's pixel scale, named for assistive tech. |
| `custom-sprite-frame` | One frame of a sprite sheet, placed inside an object. |
| `custom-court-scoreboard` | A pickleball court's LED scoreboard showing the live game on its court (from `lib/court-score-store.ts`): score, serving side and server number. Dark between games. Blue is the east team, Green the west. |
| `custom-wall-time` | 12-hour wall clocks (with AM/PM) and tear-off calendars (month, day, year) in the kitchen, in the viewer's local time. |
| `custom-status-glyph` | Agent status as a shape: hollow = idle, solid = working, diamond = waiting. Always next to the status word. |

Add a row when you add a shared or reusable component.

## 12. Feedback & Confirmation

**The cost of being wrong decides the pattern.** Reversible actions run at once and offer Undo. Anything that can't be undone asks first.

| Action | Before | After |
|---|---|---|
| Reversible (save, toggle, dismiss) | Nothing | Toast, with **Undo** where it makes sense |
| Can't be undone, or affects something outside the app | `AlertDialog` naming the object | Toast after the server confirms |
| **An agent's proposed action** | A preview of what it will do and why, then the human approves or rejects (04) | Toast, and the agent's status updates |

- **Toasts (sonner):** success and info close after ~5 s, and errors stay until dismissed. At most 3 visible. The title names what happened, and the description gives the next step.
- **AlertDialog copy:** the title names the object. The body says what happens. The confirm button repeats the verb. Initial focus goes on **Cancel**.

## 13. States (design all of them)

| State | Rule |
|---|---|
| Default / hover / focus / active | Visible focus ring. Pressed state within 100 ms. |
| Disabled | Faded, still visible, with the reason nearby. Don't hide an unavailable control. |
| Loading | Skeletons keep the page's shape. Buttons keep their width and change the label ("Saving…"). |
| Long work (> 3 s) | Progress, and cancel where possible. |
| Empty | Icon, one-line title, a hint for how to fill it, one action. |
| No results | The same, with **Clear filters**. |
| Error | Plain cause + fix + action. Field errors sit under the field. |
| Partial | Show what loaded and mark what failed. One failed part ≠ the whole page failing. |
| Success | A clear end state, with the next step ready. |
| Long text | Truncate with a tooltip, or wrap. Never break the layout. |
| Slow / offline | Show the last-updated time. Disable actions that can't work, with a reason. |

## 14. Copy

- **Titles name the thing.**
- **The line under a title reports state** ("7 agents at their desks. No events yet."), never a description of the page.
- **Buttons are verb + object, naming the outcome:** "Approve block", "Start feed".
- **Plain words.** No internal names or jargon. Errors say what to do.

## 15. Review Checklist

Mark each item pass or fail and cite the element. Report findings ranked by user impact.

**Critical (blocks release)**
- [ ] Targets are ≥ 24×24 everywhere, and 44 px for touch-primary controls
- [ ] Keyboard access and a visible focus ring everywhere
- [ ] Contrast meets AA; color is never the only signal
- [ ] Anything over 400 ms has a loading state, and anything over 3 s has progress
- [ ] Errors say what happened and how to fix it, with an action
- [ ] Actions that can't be undone confirm first; reversible actions offer Undo
- [ ] Every input has a visible label

**Structure**
- [ ] One primary action per view, and at most two accent buttons
- [ ] Nav and menus grouped past ~7 items
- [ ] Grouping is clear from spacing and consistent styling
- [ ] All §13 states designed
- [ ] Plain words; buttons are verbs naming the outcome

**System**
- [ ] Any new `custom-` component is justified, named `custom-<name>` and in the right folder (§11)
- [ ] Tokens only: no hex, no palette classes, no arbitrary sizes
- [ ] Icons from lucide, next to a word or with an `aria-label`
- [ ] Office art is PNG (floor) or a sprite sheet (avatars), with no text baked in (§10)

## Don't

- Apply a law blindly when the context or user evidence says otherwise.
- Trade usability for aesthetics.
- Add options "just in case".
