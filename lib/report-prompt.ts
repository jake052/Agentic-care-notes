import { NODE_IDS, NODE_LABELS, type AppUIMessage, type NodeId } from '@/lib/types';

export type ReportPromptInput = {
  personName: string;
  shiftType: string;
  nodeMessages: Record<NodeId, AppUIMessage[]>;
  handoverAnswer: string | null;
};

export function buildReportPrompt({
  personName,
  shiftType,
  nodeMessages,
  handoverAnswer,
}: ReportPromptInput): string {
  const safeName = personName.replace(/[\r\n]/g, ' ').trim();
  const safeShift = shiftType.replace(/[\r\n]/g, ' ').trim();
  const safeHandover = handoverAnswer?.replace(/[\r\n]+/g, '\n').trim() ?? null;

  const transcriptSections: string[] = [];
  const unrecordedNodes: string[] = [];

  for (const nodeId of NODE_IDS) {
    const messages = nodeMessages[nodeId];
    if (!messages || messages.length === 0) {
      unrecordedNodes.push(NODE_LABELS[nodeId]);
      continue;
    }
    const lines: string[] = [`--- ${NODE_LABELS[nodeId]} ---`];
    let hasText = false;
    for (const m of messages) {
      const textParts = m.parts.filter((p) => p.type === 'text') as Array<{
        type: 'text';
        text: string;
      }>;
      const text = textParts.map((p) => p.text).join('');
      if (text.length === 0) continue;
      hasText = true;
      const prefix = m.role === 'user' ? 'Worker' : 'AI';
      lines.push(`${prefix}: ${text}`);
    }
    if (!hasText) {
      unrecordedNodes.push(NODE_LABELS[nodeId]);
      continue;
    }
    transcriptSections.push(lines.join('\n'));
  }

  const handoverSection = safeHandover
    ? `HANDOVER NOTE FROM WORKER: ${safeHandover}`
    : 'No handover note provided.';

  const unrecordedLine =
    unrecordedNodes.length > 0
      ? `\nUNRECORDED NODES: ${unrecordedNodes.join(', ')}`
      : '';

  return [
    `You are generating a formal daily care note for ${safeName}.`,
    `Shift type: ${safeShift}.`,
    ``,
    `OUTPUT FORMAT (strict rules — violating any rule is a failure):`,
    `1. Plain text ONLY. No asterisks, no markdown headers (#), no bullet points, no bold, no italic. Just sentences and paragraphs.`,
    `2. Use ${safeName}'s name throughout. NEVER use "client", "resident", "service user", or "the participant".`,
    `3. Any time you report a worker's interpretation, opinion, or professional judgment, prefix it exactly with: Worker's assessment:`,
    `4. Follow TARP structure: Time/context line, then for each activity — Activity name, Response/observations, Progress notes.`,
    `5. Begin with: ${safeName} — ${safeShift}, [today's date]`,
    `6. For each recorded node, write a section with the activity name as a plain-text label on its own line (e.g., "Personal Care"), followed by paragraphs describing what happened.`,
    `7. After all activity sections, if a handover note was provided, write a "Handover" section.`,
    `8. End with: Not recorded this shift: ${unrecordedNodes.length > 0 ? unrecordedNodes.join(', ') : '[omit this line — all nodes were recorded]'}.`,
    `9. Target length: 150–300 words for a quiet shift (few events), 300–500 words for a busy shift (incidents, refusals, health concerns).`,
    `10. Write in past tense, third person. Professional but warm — like a skilled support worker writing for the next shift.`,
    ``,
    `TRANSCRIPTS:`,
    ...transcriptSections,
    ``,
    handoverSection,
    unrecordedLine,
  ].join('\n');
}
