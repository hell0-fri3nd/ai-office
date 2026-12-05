import { STATUS_LABEL } from '../_lib/agents';
import { AVATAR_HEIGHT_M, metersToFloorWidthPercent, projectToScreen } from '../_lib/floor-plan';

import CustomStatusGlyph from './custom-status-glyph';

import type { Agent } from '../_lib/agents';

type CustomAgentPlateProps = {
  agent: Agent;
  isVisible: boolean;
  isActive: boolean;
  isSelected: boolean;
  onHover: (agentId: string | null) => void;
  onSelect: (agentId: string) => void;
};

const TILE_WIDTH_M = 2.2;

const CustomAgentPlate = ({ agent, isVisible, isActive, isSelected, onHover, onSelect }: CustomAgentPlateProps) => {
  const { leftPercent, topPercent } = projectToScreen(agent.seat);

  return (
    <li hidden={!isVisible} className="absolute" style={{ left: `${leftPercent}%`, top: `${topPercent}%` }}>
      <svg
        aria-hidden
        viewBox="0 0 2 1"
        className={`absolute -translate-x-1/2 -translate-y-1/2 overflow-visible fill-primary/25 stroke-primary transition-opacity duration-200 ${isActive ? 'opacity-100' : 'opacity-0'}`}
        style={{ width: `${metersToFloorWidthPercent(TILE_WIDTH_M)}cqw` }}
      >
        <polygon points="1,0 2,0.5 1,1 0,0.5" strokeWidth={2} vectorEffect="non-scaling-stroke" />
      </svg>
      <button
        type="button"
        aria-pressed={isSelected}
        aria-label={`${agent.name} agent, ${STATUS_LABEL[agent.status]}`}
        onClick={() => onSelect(agent.id)}
        onPointerEnter={() => onHover(agent.id)}
        onPointerLeave={() => onHover(null)}
        onFocus={() => onHover(agent.id)}
        onBlur={() => onHover(null)}
        className={`absolute left-0 flex min-h-6 -translate-x-1/2 items-center gap-1.5 px-2 font-display text-sm whitespace-nowrap shadow-[2px_2px_0_0_var(--background)] transition-transform duration-200 after:absolute after:top-full after:left-1/2 after:h-2 after:w-0.5 after:-translate-x-1/2 after:bg-inherit after:content-[''] motion-reduce:transition-none ${isActive ? 'z-10 -translate-y-0.5 bg-primary text-primary-foreground' : 'bg-foreground text-background'}`}
        style={{ bottom: `${metersToFloorWidthPercent(AVATAR_HEIGHT_M)}cqw` }}
      >
        <CustomStatusGlyph status={agent.status} />
        {agent.name}
      </button>
    </li>
  );
};

export default CustomAgentPlate;
