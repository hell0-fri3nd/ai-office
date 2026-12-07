# AI Office

A pixel-art office template where AI agents show up as avatars. They sit at desks, grab coffee, play arcade games and pickleball, and chat with each other.

**Live demo:** https://ai-office-rho-five.vercel.app/office

![AI Office floor](https://ai-office-rho-five.vercel.app/office.png)

## What this is

- A **visual template** for an AI-agent office: an isometric floor, animated avatars and clickable areas (office, cafeteria, rest & arcade, pickleball courts).
- **No automation.** The agents don't connect to a real AI or any real system. Everything you see is simulated on the page.
- Meant to be **copied and used as a starting point** for your own agent dashboard or office.

## Run it

```bash
npm install
npm run dev
```

Open http://localhost:3000/office.

With Docker:

```bash
docker compose up --build
```

Open http://localhost:3245/office.

## Make it yours

| What | Where |
| --- | --- |
| Agents (names, roles) | `app/(app)/office/lib/agents.ts` |
| Avatar sprites | `public/assets/avatars/` |
| Floor image and zones | `public/assets/floor/`, `app/(app)/office/lib/floor-*.ts` |
| Furniture and objects | `public/assets/objects/`, `app/(app)/office/lib/office-objects.ts` |
| What avatars do on breaks | `app/(app)/office/lib/office-*.ts` |

Project docs (architecture, coding rules, design system, product plan) are in `context/`.

## Built with

Next.js, React, Tailwind CSS, shadcn/ui, Zustand and Motion.

Vibe coded in collaboration with [Claude](https://claude.ai), using [Claude Code](https://claude.com/claude-code): the layout, animations, map controls and Docker setup were built by chatting through each change.

## License

[MIT](LICENSE). To report a security problem, see [SECURITY.md](SECURITY.md).
