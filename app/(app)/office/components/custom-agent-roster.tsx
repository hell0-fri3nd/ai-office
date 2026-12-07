import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';

import { AGENT_GROUPS, STATUS_LABEL } from '../lib/agents';

import CustomStatusGlyph from './custom-status-glyph';

import type { Agent } from '../lib/agents';

type CustomAgentRosterProps = {
  agents: Agent[];
  activeAgentId: string | null;
  selectedAgentId: string | null;
  onHover: (agentId: string | null) => void;
  onSelect: (agentId: string) => void;
};

const CustomAgentRoster = ({
  agents,
  activeAgentId,
  selectedAgentId,
  onHover,
  onSelect,
}: CustomAgentRosterProps) => (
  <section aria-labelledby="roster-title" className="flex flex-col gap-6">
    <h2 id="roster-title" className="font-display text-xl">
      Agents
    </h2>
    <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
      {AGENT_GROUPS.map((group) => (
        <div key={group.id} className="flex flex-col gap-2">
          <h3 className="text-sm text-muted-foreground">{group.title}</h3>
          <ul className="flex flex-col border-t border-border">
            {agents
              .filter((agent) => agent.group === group.id)
              .map((agent) => (
                <li key={agent.id} className="border-b border-border">
                  <Button
                    variant="ghost"
                    aria-pressed={agent.id === selectedAgentId}
                    onClick={() => onSelect(agent.id)}
                    onPointerEnter={() => onHover(agent.id)}
                    onPointerLeave={() => onHover(null)}
                    onFocus={() => onHover(agent.id)}
                    onBlur={() => onHover(null)}
                    className={cn(
                      'grid h-auto min-h-11 w-full grid-cols-[minmax(0,1fr)_auto] items-baseline justify-stretch gap-x-4 border-0 border-l-4 px-3 py-2.5 text-left font-normal whitespace-normal transition-colors duration-200 active:bg-border motion-reduce:transition-none',
                      agent.id === activeAgentId ? 'border-primary bg-card' : 'border-transparent',
                    )}
                  >
                    <span className="font-display text-lg">{agent.name}</span>
                    <span className="flex items-center gap-2 text-sm text-muted-foreground">
                      <CustomStatusGlyph status={agent.status} />
                      {STATUS_LABEL[agent.status]}
                    </span>
                    <span className="col-span-2 text-sm text-muted-foreground">
                      {agent.duty}
                    </span>
                  </Button>
                </li>
              ))}
          </ul>
        </div>
      ))}
    </div>
  </section>
);

export default CustomAgentRoster;
