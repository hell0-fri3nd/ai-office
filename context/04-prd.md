# 04 — Product Requirements

What **ai-office** builds, phase by phase. Architecture is in `01-architecture.md`, coding style is in `02-coding-rules.md`, and the UI system is in `03-design-systems.md`.

> **Status:** Living document. New phases are added at the end (§3). **Current phase: Phase 1, SOC Office.**

---

## 1. Product

**ai-office** is a virtual office staffed by AI agents. Each agent has a job, and each one shows up in the office as an **avatar**. A human watches the office, sees what every agent is doing and makes the final calls.

## 2. Phases

| Phase | Name | Status |
|---|---|---|
| 1 | SOC Office | `active` |

## 3. Adding a Phase

1. Add a row to §2.
2. Copy the Phase 1 section, rename it `## Phase <n> — <Name>`, and fill it in.
3. Add a line to the changelog (§4).

---

## Phase 1 — SOC Office

### Goal

Copy a **Security Operations Center (SOC)** as an AI office. A SOC team watches a company's digital activity and logs around the clock, to catch unusual behavior early and respond before it becomes an attack. Here, AI agents do that monitoring, each one as an avatar at its desk.

### What the SOC monitors

| Area | What the agent watches for |
|---|---|
| **Networks and traffic** | Unusual data spikes, suspicious connections, attempts to sneak past firewalls |
| **Endpoints** (laptops, phones, servers) | Signs of malware, unauthorized programs, devices acting strangely |
| **User accounts and identities** | Failed logins, logins from odd places at odd hours, privilege changes |
| **Cloud apps, databases and websites** | Data access anomalies, configuration changes, signs of tampering |

Phase 1 uses **simulated events**, not real systems.

### Agents (avatars)

| Avatar | Role | Does |
|---|---|---|
| 🌐 **Network Agent** | Network monitor | Watches traffic and firewall logs for spikes, suspicious connections and bypass attempts |
| 💻 **Endpoint Agent** | Endpoint monitor | Watches laptops, phones and servers for malware, unauthorized programs and strange behavior |
| 🔑 **Identity Agent** | Account monitor | Watches logins and accounts for failed logins, odd places or hours, and privilege changes |
| ☁️ **Cloud Agent** | Cloud / data monitor | Watches cloud apps, databases and websites for data access anomalies, config changes and tampering |
| 🔍 **Analyst Agent** | Triage + investigation | Takes alerts from the monitors, decides *real* or *false alarm* and explains why |
| 🚨 **Responder Agent** | Incident response | Suggests what to do (block IP, isolate device, disable account) and waits for human approval |
| 📋 **SOC Lead Agent** | Manager | Summarizes the shift: what happened, what's open, what needs a human |

The emojis are placeholders. Each agent will get a pixel-art sprite sheet with idle, working and waiting frames, sitting at its desk on the floor image (03 §10).

### How it works

```
Simulated events ──▶ Monitor agents (Network · Endpoint · Identity · Cloud)
                            │ alert
                            ▼
                      Analyst Agent ──▶ false alarm → closed
                            │ real threat
                            ▼
                     Responder Agent ──▶ Human approves? ──▶ action (simulated)
                            │
                            ▼
                      SOC Lead Agent ──▶ shift summary
```

### Must have

- An **office view** showing every agent avatar, with its status (idle, working, waiting) and what it's working on.
- A **simulated event feed** for the four monitored areas (network, endpoint, identity, cloud), which the user can start and stop.
- An **alert list** and an **alert detail** view that show what each agent did and why.
- A **human approval** step before any response action. In Phase 1, actions are simulated only.
- A **shift summary** from the SOC Lead Agent.

### Not in Phase 1

- Connecting to real networks, devices, accounts, cloud services or security tools.
- Login, users or a database (01 §12).
- Real response actions.

### Done when

- A simulated attack (e.g. a login from an odd place, then a privilege change, then a spike of data leaving the database) flows from the monitors to the Analyst, the Responder and the human approval, and ends in a shift summary.
- You can watch it happen live in the office view, avatar by avatar.

---

## 4. Changelog

| Date | Change |
|---|---|
| 2026-12-05 | Created. Phase 1 — SOC Office. |
| 2026-12-05 | Phase 1 monitoring areas set to: networks, endpoints, identities, cloud/data. Email Agent replaced by Cloud Agent. |
| 2026-12-05 | Avatar art set: pixel-art sprite sheets on a PNG floor (03 §10). |

## Don't

- Connect to real systems in Phase 1.
- Let an agent take an action without human approval.
- Add a phase's details outside its own section.
