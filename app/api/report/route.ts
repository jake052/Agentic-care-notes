import {
  streamText,
  createUIMessageStream,
  createUIMessageStreamResponse,
} from 'ai';
import { openai } from '@ai-sdk/openai';
import { z } from 'zod';
import { buildReportPrompt } from '@/lib/report-prompt';
import { NODE_IDS, type AppUIMessage, type NodeId } from '@/lib/types';

export const maxDuration = 30;

const ReportRequestSchema = z.object({
  personName: z.string().min(1).max(120),
  shiftType: z.string().min(1).max(120),
  nodeMessages: z.record(
    z.enum(NODE_IDS as unknown as [NodeId, ...NodeId[]]),
    z.array(z.any()),
  ),
  handoverAnswer: z.string().max(5000).nullable(),
});

export async function POST(req: Request): Promise<Response> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return new Response('Invalid JSON', { status: 400 });
  }

  const parsed = ReportRequestSchema.safeParse(body);
  if (!parsed.success) {
    return new Response(`Invalid request: ${parsed.error.message}`, { status: 400 });
  }
  const { personName, shiftType, nodeMessages: rawNodeMessages, handoverAnswer } = parsed.data;

  const nodeMessages: Record<NodeId, AppUIMessage[]> = {
    'personal-care': (rawNodeMessages['personal-care'] ?? []) as AppUIMessage[],
    meals: (rawNodeMessages.meals ?? []) as AppUIMessage[],
    activities: (rawNodeMessages.activities ?? []) as AppUIMessage[],
  };

  const stream = createUIMessageStream({
    execute: async ({ writer }) => {
      const result = streamText({
        model: openai('gpt-4o'),
        system: buildReportPrompt({ personName, shiftType, nodeMessages, handoverAnswer }),
        messages: [{ role: 'user', content: 'Generate the care note.' }],
      });
      writer.merge(result.toUIMessageStream());
    },
    onError: (err) => {
      console.error('[/api/report] stream error:', err);
      return err instanceof Error ? err.message : 'Stream error';
    },
  });

  return createUIMessageStreamResponse({ stream });
}
