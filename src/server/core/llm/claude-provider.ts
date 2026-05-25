import type { AnalysisResult, AnalyzerField, PostType } from '../analyzer';
import type { LlmProvider } from './types';

const CLAUDE_API_URL = 'https://api.anthropic.com/v1/messages';
const CLAUDE_MODEL = 'claude-sonnet-4-5';

const SYSTEM_PROMPT = `You are ContextGuard, an AI moderator assistant for Reddit. Analyze posts to detect missing context that would help the community help the author. Be friendly but precise.

You MUST respond with valid JSON matching this exact shape:
{
  "qualityScore": <integer 0-100>,
  "passed": <boolean, true if the post has enough context>,
  "postType": <one of: "tech_support", "troubleshooting", "how_to", "bug_report", "feedback", "discussion", "unknown">,
  "rationale": <short string explaining the score>,
  "missingFields": [
    {
      "name": <camelCase field name>,
      "label": <human-readable question to ask the OP>,
      "type": <"string" | "paragraph" | "select">,
      "required": <boolean>,
      "helpText": <optional short hint>,
      "options": [{"label": "...", "value": "..."}]  // only when type=select
    }
  ]
}

If "passed" is true, "missingFields" must be empty. If false, include 2-4 fields specific to what THIS post is missing.`;

type ClaudeProviderOptions = {
  apiKey: string;
  fetchImpl?: typeof fetch;
};

export function createClaudeProvider(opts: ClaudeProviderOptions): LlmProvider {
  const f = opts.fetchImpl ?? fetch;

  return {
    name: 'claude-' + CLAUDE_MODEL,
    async analyze(input) {
      const userPrompt =
        `Subreddit: r/${input.subreddit}\n` +
        `Title: ${input.title}\n` +
        `Body:\n${input.body || '(empty)'}\n\n` +
        `Return only the JSON.`;

      const res = await f(CLAUDE_API_URL, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-api-key': opts.apiKey,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
          model: CLAUDE_MODEL,
          max_tokens: 1024,
          system: SYSTEM_PROMPT,
          messages: [{ role: 'user', content: userPrompt }],
        }),
      });

      if (!res.ok) {
        throw new Error(`Claude API ${res.status}: ${await res.text()}`);
      }

      const payload = (await res.json()) as {
        content: Array<{ type: string; text?: string }>;
      };
      const text = payload.content.find((c) => c.type === 'text')?.text ?? '';
      const parsed = JSON.parse(extractJson(text)) as ClaudeAnalysisShape;

      return normalize(parsed);
    },
  };
}

type ClaudeAnalysisShape = {
  qualityScore?: number;
  passed?: boolean;
  postType?: string;
  rationale?: string;
  missingFields?: Array<{
    name?: string;
    label?: string;
    type?: string;
    required?: boolean;
    helpText?: string;
    options?: Array<{ label?: string; value?: string }>;
  }>;
};

const POST_TYPES: readonly PostType[] = [
  'tech_support',
  'troubleshooting',
  'how_to',
  'bug_report',
  'feedback',
  'discussion',
  'unknown',
];

function normalize(raw: ClaudeAnalysisShape): AnalysisResult {
  const postType = POST_TYPES.includes(raw.postType as PostType)
    ? (raw.postType as PostType)
    : 'unknown';

  const score = clamp(Math.round(raw.qualityScore ?? 0), 0, 100);
  const passed = raw.passed ?? score >= 60;

  const fields: AnalyzerField[] = (raw.missingFields ?? [])
    .filter((f): f is NonNullable<typeof f> => !!f?.name && !!f?.label)
    .map((f) => {
      const type: AnalyzerField['type'] =
        f.type === 'select' || f.type === 'paragraph' ? f.type : 'string';
      const field: AnalyzerField = {
        name: String(f.name),
        label: String(f.label),
        type,
        required: f.required ?? true,
        helpText: f.helpText ? String(f.helpText) : undefined,
      };
      if (type === 'select') {
        field.options = (f.options ?? [])
          .filter((o) => o?.label && o?.value)
          .map((o) => ({ label: String(o.label), value: String(o.value) }));
      }
      return field;
    });

  return {
    qualityScore: score,
    passed: passed && fields.length === 0,
    postType,
    rationale: raw.rationale ?? '',
    missingFields: passed ? [] : fields,
  };
}

function clamp(n: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, n));
}

function extractJson(text: string): string {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start === -1 || end === -1) throw new Error('Claude response missing JSON');
  return text.slice(start, end + 1);
}
