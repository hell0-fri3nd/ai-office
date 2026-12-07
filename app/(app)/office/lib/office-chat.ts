import { facingFor } from './office-life';

import type { AvatarId } from './avatars';
import type { ActivityId, Walker } from './office-life';

// People near each other strike up short conversations: one line at a time, taking turns, about
// whatever they are doing. Anyone standing turns to face the person they are talking to.

type Topic = 'work' | 'coffee' | 'food' | 'smoke' | 'rest' | 'games' | 'chat';

const TOPIC_OF: Partial<Record<ActivityId, Topic>> = {
  working: 'work',
  coffee: 'coffee',
  eating: 'food',
  smoking: 'smoke',
  lounge: 'rest',
  billiards: 'games',
  'table-tennis': 'games',
  darts: 'games',
  arcade: 'games',
  ps5: 'games',
};

// Each exchange alternates speakers, starting with whoever opened the conversation.
const EXCHANGES: Record<Topic, readonly (readonly string[])[]> = {
  work: [
    ['Seeing this spike on the VPN?', 'Same IP all morning.', "I'll open a ticket."],
    ['Can you check this alert?', 'Looks like a false positive.', 'Closing it, then.'],
    ["Who's on call tonight?", 'Me. Again.', "I'll bring you coffee."],
    ['Phishing report from finance.', 'Same sender as last week?', 'Blocking the domain now.'],
    ['The new firewall rule is live.', 'Traffic looks clean so far.'],
    ['Did the backup job finish?', 'Green across the board.'],
  ],
  coffee: [
    ['Third cup already?', 'Long night shift.', 'Fair enough.'],
    ['The machine works again!', 'Finally.'],
    ['Out of oat milk again.', "I'll add it to the list."],
  ],
  food: [
    ['What did you bring?', 'Adobo, from home.', 'Smells great.'],
    ['Early lunch?', 'Skipped breakfast.'],
    ['Want some?', "I'm good, thanks."],
  ],
  smoke: [
    ["Patch window's tonight, right?", 'Ten to midnight.', 'Long one, then.'],
    ['Quiet day so far.', "Don't jinx it."],
  ],
  rest: [
    ['Five minutes, then back.', 'Same.'],
    ['Did you watch the game?', 'Fell asleep at halftime.'],
    ['This sofa is too comfy.', "Don't get used to it."],
  ],
  games: [
    ['Your turn.', 'Watch this.'],
    ['Best of three?', "You're on."],
    ['Rematch?', 'After my call.'],
    ['Lucky shot.', 'Pure skill.'],
  ],
  chat: [
    ["How's the shift going?", 'Busy, but fine.'],
    ['Meeting moved to three.', 'Thanks for the heads-up.'],
    ['Nice shirt.', 'Thanks!'],
  ],
};

const MAX_CHATS = 3;
const TALK_DISTANCE_M = 2.6;
const LINE_MS = 2600;
const PAUSE_MS = 600;
const NEXT_CHAT_MS: [number, number] = [2500, 6500];
// After a conversation, a person keeps to themselves for a while before chatting again.
const QUIET_MS = 25_000;

type Chat = { people: [AvatarId, AvatarId]; lines: readonly string[]; startedAt: number };

export type Chats = { list: Chat[]; nextAt: number; quietUntil: Map<AvatarId, number> };

export const startChats = (): Chats => ({ list: [], nextAt: 0, quietUntil: new Map() });

const random = (min: number, max: number) => min + Math.random() * (max - min);
const pickOne = <T>(items: readonly T[]) => items[Math.floor(Math.random() * items.length)];
const distance = (a: Walker, b: Walker) => Math.hypot(a.position.x - b.position.x, a.position.y - b.position.y);

// Pickleball and darts players talk through their game's calls instead.
const canTalk = (walker: Walker) => !walker.isWalking && walker.spot.activity !== 'pickleball' && walker.spot.activity !== 'darts';
const isStanding = (walker: Walker) => walker.spot.lift === undefined;
const endsAt = (chat: Chat) => chat.startedAt + chat.lines.length * (LINE_MS + PAUSE_MS);

// Two people with a cup in hand talk about the coffee, wherever they sit.
const topicFor = (a: Walker, b: Walker): Topic => {
  if (a.hasCoffee && b.hasCoffee) return 'coffee';
  return a.spot.activity === b.spot.activity ? (TOPIC_OF[a.spot.activity] ?? 'chat') : 'chat';
};

export const stepChats = (chats: Chats, crowd: readonly Walker[], now: number) => {
  const byId = new Map(crowd.map((walker) => [walker.id, walker]));

  // A conversation ends when its lines run out, or when someone walks off.
  chats.list = chats.list.filter((chat) => {
    const people = chat.people.map((id) => byId.get(id));
    const [a, b] = people;
    const isOver = now >= endsAt(chat) || !a || !b || !canTalk(a) || !canTalk(b) || distance(a, b) > TALK_DISTANCE_M;
    if (!isOver) return true;
    people.forEach((walker) => {
      if (!walker) return;
      chats.quietUntil.set(walker.id, now + QUIET_MS);
      // Turn back to what they were doing.
      if (!walker.isWalking && isStanding(walker)) walker.facing = walker.spot.facing;
    });
    return false;
  });

  // Standing people face whoever they are talking to.
  chats.list.forEach(({ people: [first, second] }) => {
    const a = byId.get(first);
    const b = byId.get(second);
    if (!a || !b) return;
    if (isStanding(a)) a.facing = facingFor(a.position, b.position);
    if (isStanding(b)) b.facing = facingFor(b.position, a.position);
  });

  if (now < chats.nextAt || chats.list.length >= MAX_CHATS) return;
  chats.nextAt = now + random(...NEXT_CHAT_MS);

  const busy = new Set(chats.list.flatMap(({ people }) => people));
  const free = crowd.filter((walker) => canTalk(walker) && !busy.has(walker.id) && now >= (chats.quietUntil.get(walker.id) ?? 0));
  const pairs = free.flatMap((a, i) =>
    free.slice(i + 1).filter((b) => b.spot.zone === a.spot.zone && distance(a, b) <= TALK_DISTANCE_M).map((b) => [a, b] as const),
  );
  if (pairs.length === 0) return;
  const [a, b] = pickOne(pairs);
  chats.list.push({ people: [a.id, b.id], lines: pickOne(EXCHANGES[topicFor(a, b)]), startedAt: now });
};

// What a person is saying right now, if anything.
export const lineOf = (chats: Chats, id: AvatarId, now: number) => {
  const chat = chats.list.find(({ people }) => people.includes(id));
  if (!chat) return undefined;
  const turn = Math.floor((now - chat.startedAt) / (LINE_MS + PAUSE_MS));
  const isSpeaking = now - chat.startedAt - turn * (LINE_MS + PAUSE_MS) < LINE_MS;
  if (!isSpeaking || chat.people[turn % 2] !== id) return undefined;
  return chat.lines[turn];
};
