# ai-office

A virtual office staffed by AI agents. Next.js only (App Router), no separate backend.

## Read first

Before you write or change anything, read the files in `context/` that match the task:

| File | Read it when |
| --- | --- |
| `context/01-architecture.md` | Always. Structure, data flow, server vs client. It wins when the other files disagree with it. |
| `context/02-coding-rules.md` | You write or review any code. |
| `context/03-design-systems.md` | You design, build or review a page or component. |
| `context/04-prd.md` | You need to know what to build, or which phase is current. |

If you are unsure which apply, read them in order, 01 to 04.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
