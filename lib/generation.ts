import Anthropic from '@anthropic-ai/sdk';

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

type Metrics = Record<string, { value: number; unit?: string }>;

function computeDeltas(current: Metrics, previous: Metrics): Record<string, { delta: number; pct: number }> {
  const result: Record<string, { delta: number; pct: number }> = {};
  for (const key of Object.keys(current)) {
    const curr = current[key]?.value ?? 0;
    const prev = previous[key]?.value ?? 0;
    if (prev !== 0) {
      const delta = curr - prev;
      result[key] = { delta, pct: Math.round((delta / prev) * 100) };
    }
  }
  return result;
}

function formatMetricsTable(metrics: Metrics, deltas: Record<string, { delta: number; pct: number }>): string {
  return Object.entries(metrics)
    .map(([key, m]) => {
      const d = deltas[key];
      const deltaStr = d
        ? ` (${d.delta >= 0 ? '+' : ''}${d.delta} ${m.unit ?? ''}, ${d.pct >= 0 ? '+' : ''}${d.pct}%)`
        : '';
      return `- ${key}: ${m.value}${m.unit ? ' ' + m.unit : ''}${deltaStr}`;
    })
    .join('\n');
}

export async function generateDraft(params: {
  company: { name: string; stage: string | null };
  period: string;
  currentMetrics: Metrics;
  previousMetrics: Metrics;
  previousUpdateBody?: string | null;
  voiceSample?: string | null;
  founderInputs: { wins: string; challenges: string; asks: string };
}): Promise<string> {
  const { company, period, currentMetrics, previousMetrics, previousUpdateBody, voiceSample, founderInputs } = params;

  // Math is done in code — never let the LLM compute numbers
  const deltas = computeDeltas(currentMetrics, previousMetrics);
  const metricsTable = formatMetricsTable(currentMetrics, deltas);

  const systemPrompt = `You are helping a startup founder write their monthly investor update.
Your output should be a polished, clear email — not a template with placeholder text.
Rules you must follow:
1. Use ONLY the metrics provided. Do not invent or estimate any numbers.
2. If a metric declined, say so plainly and briefly mention what's being done about it.
3. Do not use corporate filler ("excited to share", "going forward", "synergies").
4. Keep it under 400 words total.
5. Never start with "Dear Investors" — start with the TL;DR.
${voiceSample ? '6. Mirror the writing style of the voice sample provided — same sentence length, formality level, and tone.' : ''}`;

  const userPrompt = `Write a ${period} investor update for ${company.name} (${company.stage ?? 'seed'} stage).

METRICS (pre-computed — do not recalculate):
${metricsTable}

FOUNDER INPUTS:
Wins: ${founderInputs.wins}
Challenges: ${founderInputs.challenges}
Key asks: ${founderInputs.asks}

${previousUpdateBody ? `PREVIOUS UPDATE (for continuity — reference what was said last month where relevant):\n${previousUpdateBody.slice(0, 1500)}` : ''}

${voiceSample ? `VOICE SAMPLE (match this writing style):\n${voiceSample.slice(0, 800)}` : ''}

Structure: TL;DR (2 sentences) → Metrics table → Wins → Challenges → Asks → One-line runway note if available.
Write the email body only. No subject line.`;

  const message = await client.messages.create({
    model: 'claude-haiku-4-5-20251001',
    max_tokens: 1024,
    messages: [{ role: 'user', content: userPrompt }],
    system: systemPrompt,
  });

  const block = message.content[0];
  if (block.type !== 'text') throw new Error('Unexpected response type from LLM');
  return block.text;
}
