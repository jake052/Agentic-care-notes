import type { UIMessage } from 'ai';

export type NodeId = 'personal-care' | 'meals' | 'activities';

// AI SDK v6 DataUIPart shape: payload is nested under `data`, not at the top level.
export type DataNodeStatusPart = {
  type: 'data-node-status';
  data: { status: 'complete' | 'in-progress' };
};

// AppUIMessage extends UIMessage with the custom data part for completion signals.
// Per CONTEXT.md D-09 — typed data parts pattern from Vercel AI SDK v6.
export type AppUIMessage = UIMessage & {
  parts: (UIMessage['parts'][number] | DataNodeStatusPart)[];
};

export type NodeStatus = 'incomplete' | 'in-progress' | 'complete';

export type ScreenName = 'start' | 'chat' | 'timetable' | 'transcript' | 'handover' | 'note';

// Per CONTEXT.md D-08 — full session shape.
export type SessionState = {
  personName: string;
  shiftType: string;
  nodeStatuses: Record<NodeId, NodeStatus>;
  nodeMessages: Record<NodeId, AppUIMessage[]>;
  handoverAnswer: string | null;
};

// Demo defaults per UI-SPEC.md Copywriting Contract.
export const DEFAULT_PERSON_NAME = 'Sarah Mitchell';
export const DEFAULT_SHIFT_TYPE = 'Morning shift';
export const NODE_IDS: readonly NodeId[] = ['personal-care', 'meals', 'activities'] as const;
export const MAX_EXCHANGES_PER_NODE = 7;

export const NODE_LABELS: Record<NodeId, string> = {
  'personal-care': 'Personal Care',
  meals: 'Meals',
  activities: 'Activities',
};
