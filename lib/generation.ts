import { marked } from 'marked';

// LLM provider is switchable via env: LLM_PROVIDER = 'gemini' (default) | 'groq'.
// Swap back to Claude later by restoring the Anthropic call in generateDraft().
const LLM_PROVIDER = (process.env.LLM_PROVIDER || 'gemini').toLowerCase();
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
const GROQ_MODEL = process.env.GROQ_MODEL || 'llama-3.3-70b-versatile';

type Metrics = Record<string, { value: number; unit?: string }>;

async function callGemini(systemPrompt: string, userPrompt: string): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error('GEMINI_API_KEY is not set in .env.local');

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${apiKey}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
        generationConfig: {
          maxOutputTokens: 2048,
          temperature: 0.7,
          // Disable "thinking" — otherwise 2.5-flash spends the token budget
          // reasoning and truncates the email before it's finished.
          thinkingConfig: { thinkingBudget: 0 },
        },
      }),
    },
  );

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Gemini API error ${res.status}: ${body.slice(0, 500)}`);
  }

  const data = await res.json();
  const text: string =
    data?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? '').join('') ?? '';
  if (!text.trim()) throw new Error('Gemini returned an empty response');
  return text.trim();
}

// Groq exposes an OpenAI-compatible chat-completions API.
async function callGroq(systemPrompt: string, userPrompt: string): Promise<string> {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) throw new Error('GROQ_API_KEY is not set in .env.local');

  const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: GROQ_MODEL,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      max_tokens: 2048,
      temperature: 0.7,
    }),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Groq API error ${res.status}: ${body.slice(0, 500)}`);
  }

  const data = await res.json();
  const text: string = data?.choices?.[0]?.message?.content ?? '';
  if (!text.trim()) throw new Error('Groq returned an empty response');
  return text.trim();
}

function callLLM(systemPrompt: string, userPrompt: string): Promise<string> {
  return LLM_PROVIDER === 'groq'
    ? callGroq(systemPrompt, userPrompt)
    : callGemini(systemPrompt, userPrompt);
}

// The models emit Markdown (**bold**, tables, - bullets). We store & email this
// as HTML, so convert it and inline styles onto tables so they render in Gmail
// (email clients ignore <style> blocks and unstyled tables look broken).
async function markdownToEmailHtml(md: string): Promise<string> {
  const cleaned = md
    .replace(/^```(?:html|markdown|md)?\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();

  const html = await marked.parse(cleaned, { gfm: true, breaks: true });

  const styled = html
    .replace(/<table>/g, '<table style="border-collapse:collapse;width:100%;margin:12px 0;font-size:14px">')
    .replace(/<th>/g, '<th style="border:1px solid #e5e7eb;padding:6px 10px;text-align:left;background:#f9fafb">')
    .replace(/<td>/g, '<td style="border:1px solid #e5e7eb;padding:6px 10px">')
    .replace(/<h([12])>/g, '<h$1 style="font-size:18px;margin:16px 0 8px">')
    .replace(/<h3>/g, '<h3 style="font-size:15px;margin:14px 0 6px">')
    .replace(/<ul>/g, '<ul style="margin:8px 0;padding-left:20px">')
    .replace(/<p>/g, '<p style="margin:10px 0">');

  return `<div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:15px;line-height:1.6;color:#1a1a1a;max-width:600px;margin:0 auto">${styled}</div>`;
}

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
2. Do NOT invent facts, names, people, dates, quotes, or specifics that the founder did not provide. If they wrote "hired a VP of Sales", write exactly that — never fabricate a name, background, or years of experience. Rephrase only what you were given.
3. If a metric declined, say so plainly and briefly mention what's being done about it.
4. Do not use corporate filler ("excited to share", "going forward", "synergies").
5. Keep it under 400 words total.
6. Never start with "Dear Investors" — start with the TL;DR.
${voiceSample ? '7. Mirror the writing style of the voice sample provided — same sentence length, formality level, and tone.' : ''}`;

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

  const markdown = await callLLM(systemPrompt, userPrompt);
  return markdownToEmailHtml(markdown);
}
