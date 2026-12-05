import CustomOfficeView from './_components/custom-office-view';
import CustomStatusGlyph from './_components/custom-status-glyph';
import { AGENTS, STATUS_LABEL } from './_lib/agents';

import type { AgentStatus } from './_lib/agents';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'SOC Office',
};

const STATUSES = Object.keys(STATUS_LABEL) as AgentStatus[];

// The office fills the whole window, like a game screen: the floor is the page, and the title, the
// agent counts and the map controls float over its dark edges.
const OfficePage = () => (
  <main className="relative h-dvh w-full overflow-hidden">
    <CustomOfficeView
      header={
        <header className="flex flex-col gap-1">
          <h1 className="font-display text-3xl">SOC Office</h1>
          <p className="text-sm text-muted-foreground">
            {AGENTS.length} agents at their desks. No events yet.
          </p>
        </header>
      }
      stats={
        <ul aria-label="Agents by status" className="flex flex-col gap-2">
          {STATUSES.map((status) => (
            <li key={status} className="flex items-center gap-2 text-sm">
              <CustomStatusGlyph status={status} />
              <span className="font-display text-lg tabular-nums">
                {AGENTS.filter((agent) => agent.status === status).length}
              </span>
              <span className="text-muted-foreground">{STATUS_LABEL[status]}</span>
            </li>
          ))}
        </ul>
      }
    />
  </main>
);

export default OfficePage;
