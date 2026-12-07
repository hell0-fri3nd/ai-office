import type { FloorPoint } from './floor-plan';

export type AgentStatus = 'idle' | 'working' | 'waiting';

export type AgentGroup = 'monitors' | 'response' | 'lead';

export type Agent = {
  id: string;
  name: string;
  duty: string;
  group: AgentGroup;
  status: AgentStatus;
  seat: FloorPoint;
};

export const STATUS_LABEL = {
  idle: 'Idle',
  working: 'Working',
  waiting: 'Waiting for you',
} as const satisfies Record<AgentStatus, string>;

export const AGENT_GROUPS = [
  { id: 'monitors', title: 'Monitors' },
  { id: 'response', title: 'Triage and response' },
  { id: 'lead', title: 'Shift lead' },
] as const satisfies readonly { id: AgentGroup; title: string }[];

export const AGENTS: Agent[] = [
  {
    id: 'network',
    name: 'Network',
    duty: 'Watches traffic and firewall logs',
    group: 'monitors',
    status: 'idle',
    seat: { x: 4.5, y: 17.37 },
  },
  {
    id: 'endpoint',
    name: 'Endpoint',
    duty: 'Watches laptops, phones and servers',
    group: 'monitors',
    status: 'idle',
    seat: { x: 6.1, y: 19.27 },
  },
  {
    id: 'identity',
    name: 'Identity',
    duty: 'Watches logins and account changes',
    group: 'monitors',
    status: 'idle',
    seat: { x: 9.3, y: 17.37 },
  },
  {
    id: 'cloud',
    name: 'Cloud',
    duty: 'Watches cloud apps, databases and websites',
    group: 'monitors',
    status: 'idle',
    seat: { x: 10.9, y: 19.27 },
  },
  {
    id: 'analyst',
    name: 'Analyst',
    duty: 'Decides if an alert is real or a false alarm',
    group: 'response',
    status: 'idle',
    seat: { x: 7.7, y: 28.03 },
  },
  {
    id: 'responder',
    name: 'Responder',
    duty: 'Suggests a response and waits for your approval',
    group: 'response',
    status: 'idle',
    seat: { x: 4.5, y: 29.93 },
  },
  {
    id: 'soc-lead',
    name: 'SOC Lead',
    duty: 'Summarizes the shift',
    group: 'lead',
    status: 'idle',
    seat: { x: 10.9, y: 29.93 },
  },
];
