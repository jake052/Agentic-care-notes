// app/api/chat/route.ts
//
// The AI backbone. Streams Claude Sonnet 4.6 responses via the Vercel AI SDK v6
// UIMessageStream pattern. Exposes the completeNode tool — when the AI calls it,
// the server writes a `data-node-status` typed data part with status: 'complete'.
//
// Per CONTEXT.md D-01: rate limit increments only when request body has newSession: true.
// Per CONTEXT.md D-05: completion signal is via tool + typed data part, never text-embedded JSON.
// Per CONTEXT.md D-06: system prompt receives personName, nodeType, exchangeNumber, maxExchanges.
// Per CLAUDE.md: Node.js runtime only, maxDuration = 30.

import {
  streamText,
  convertToModelMessages,
  createUIMessageStream,
  createUIMessageStreamResponse,
  tool,
  type UIMessage,
} from 'ai';
import { anthropic } from '@ai-sdk/anthropic';
import { z } from 'zod';
import { checkAndIncrement } from '@/lib/rate-limit';
import { buildSystemPrompt } from '@/lib/system-prompt';
import {
  MAX_EXCHANGES_PER_NODE,
  NODE_IDS,
  DEFAULT_PERSON_NAME,
  type NodeId,
} from '@/lib/types';

export const maxDuration = 30;

const RATE_LIMIT_MESSAGE =
  "Today's demo limit has been reached. Please try again tomorrow.";

const NodeIdSchema = z.enum(NODE_IDS as unknown as [NodeId, ...NodeId[]]);

const ChatRequestSchema = z.object({
  messages: z.array(z.any()).min(1), // UIMessage[] — typed by AppUIMessage on client
  newSession: z.boolean().optional(),
  nodeId: NodeIdSchema.optional(),
  personName: z.string().min(1).max(120).optional(),
  exchangeNumber: z.number().int().positive().optional(),
});

export async function POST(req: Request): Promise<Response> {
  // 1. Parse + validate body.
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return new Response('Invalid JSON', { status: 400 });
  }

  const parsed = ChatRequestSchema.safeParse(body);
  if (!parsed.success) {
    return new Response(`Invalid request: ${parsed.error.message}`, { status: 400 });
  }
  const {
    messages,
    newSession,
    nodeId = 'personal-care',
    personName = DEFAULT_PERSON_NAME,
    exchangeNumber,
  } = parsed.data;

  // 2. Rate limit — only increments on first turn of a new session (D-01).
  if (newSession === true) {
    const { allowed } = checkAndIncrement();
    if (!allowed) {
      return new Response(RATE_LIMIT_MESSAGE, {
        status: 429,
        headers: { 'content-type': 'text/plain; charset=utf-8' },
      });
    }
  }

  // 3. Compute exchange number if not supplied. 1-based count of user turns.
  const userTurnCount = (messages as UIMessage[]).filter((m) => m.role === 'user').length;
  const effectiveExchange = exchangeNumber ?? Math.max(1, userTurnCount);

  // 4. Build system prompt with the four D-06 fields.
  const systemPrompt = buildSystemPrompt({
    personName,
    nodeId,
    exchangeNumber: effectiveExchange,
    maxExchanges: MAX_EXCHANGES_PER_NODE,
  });

  // 5. Define the completeNode tool. The AI calls this; the server writes the typed
  //    data part below in onStepFinish. Per D-05, the execute body itself is a no-op.
  const completeNode = tool({
    description:
      'Call this when you have gathered enough information about this activity and the conversation should end. Call it on your final response after answering the worker.',
    inputSchema: z.object({
      reason: z
        .string()
        .describe('One short sentence: why are you concluding now?'),
    }),
    execute: async ({ reason }) => ({ acknowledged: true, reason }),
  });

  // 6. Stream the response, writing data-node-status when completeNode is called.
  //    Per AI SDK v6 DataUIPart type: { type: 'data-${NAME}', id?: string, data: DATA_TYPES[NAME] }
  //    The field name is `data:` not `value:`.
  const stream = createUIMessageStream({
    execute: async ({ writer }) => {
      const result = streamText({
        model: anthropic('claude-sonnet-4-6'),
        system: systemPrompt,
        messages: await convertToModelMessages(messages as UIMessage[]),
        tools: { completeNode },
        // When the model calls completeNode, emit the typed data part.
        onStepFinish: ({ toolCalls }) => {
          if (toolCalls?.some((c) => c.toolName === 'completeNode')) {
            writer.write({
              type: 'data-node-status',
              data: { status: 'complete' },
            } as Parameters<typeof writer.write>[0]);
          }
        },
      });
      writer.merge(result.toUIMessageStream());
    },
    onError: (err) => {
      console.error('[/api/chat] stream error:', err);
      return err instanceof Error ? err.message : 'Stream error';
    },
  });

  return createUIMessageStreamResponse({ stream });
}
