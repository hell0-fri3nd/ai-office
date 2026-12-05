import type { AgentStatus } from '../_lib/agents';

type CustomStatusGlyphProps = {
  status: AgentStatus;
};

// Shape carries the status as well as colour: hollow = idle, solid = working, diamond = waiting.
const STATUS_GLYPH_CLASS = {
  idle: 'border-2 border-current',
  working: 'bg-status-working',
  waiting: 'rotate-45 bg-status-waiting',
} as const satisfies Record<AgentStatus, string>;

const CustomStatusGlyph = ({ status }: CustomStatusGlyphProps) => (
  <span aria-hidden className={`inline-block size-2.5 shrink-0 ${STATUS_GLYPH_CLASS[status]}`} />
);

export default CustomStatusGlyph;
