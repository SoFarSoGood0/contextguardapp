/**
 * ContextGuard Post Analyzer
 *
 * Returns a structured analysis of a post that an LLM would typically produce.
 * The current implementation is a rule-based mock that mimics LLM output —
 * the public interface is designed so it can be swapped for a real Claude/GPT
 * call by changing only this file.
 */

export type PostType =
  | 'tech_support'
  | 'troubleshooting'
  | 'how_to'
  | 'bug_report'
  | 'feedback'
  | 'discussion'
  | 'unknown';

export type AnalyzerFieldOption = {
  label: string;
  value: string;
};

export type AnalyzerField = {
  name: string;
  label: string;
  type: 'string' | 'paragraph' | 'select';
  required: boolean;
  helpText?: string;
  options?: AnalyzerFieldOption[];
};

export type AnalysisResult = {
  qualityScore: number;
  passed: boolean;
  postType: PostType;
  rationale: string;
  missingFields: AnalyzerField[];
};

const TECH_SUPPORT_KEYWORDS = [
  'crash',
  'crashes',
  'error',
  'bug',
  'broken',
  'not working',
  "doesn't work",
  'fails',
  'failed',
  'freeze',
  'stuck',
  'black screen',
  'blue screen',
  'wont start',
  "won't start",
  'wont open',
  "won't open",
  'cant open',
  "can't open",
];

const HOW_TO_KEYWORDS = [
  'how to',
  'how do i',
  'how can i',
  'guide',
  'tutorial',
  'help me understand',
  'best way to',
];

const BUG_REPORT_KEYWORDS = ['bug report', 'reproducible', 'steps to reproduce', 'repro'];

const FEEDBACK_KEYWORDS = ['feedback', 'suggestion', 'improvement', 'feature request'];

const CODE_BLOCK_RE = /```[\s\S]*?```|(^|\n) {4,}\S/;
const URL_RE = /https?:\/\/\S+/;
const VERSION_RE = /\bv?\d+\.\d+(\.\d+)?\b/i;

function detectPostType(text: string): PostType {
  const lower = text.toLowerCase();
  if (BUG_REPORT_KEYWORDS.some((kw) => lower.includes(kw))) return 'bug_report';
  if (FEEDBACK_KEYWORDS.some((kw) => lower.includes(kw))) return 'feedback';
  if (HOW_TO_KEYWORDS.some((kw) => lower.includes(kw))) return 'how_to';
  if (TECH_SUPPORT_KEYWORDS.some((kw) => lower.includes(kw))) {
    return lower.includes('reproduce') || lower.includes('repro') ? 'troubleshooting' : 'tech_support';
  }
  return 'unknown';
}

const PLATFORM_OPTIONS: AnalyzerFieldOption[] = [
  { label: 'PC (Steam)', value: 'pc_steam' },
  { label: 'PC (Epic Games)', value: 'pc_epic' },
  { label: 'PC (Other launcher)', value: 'pc_other' },
  { label: 'PlayStation', value: 'playstation' },
  { label: 'Xbox', value: 'xbox' },
  { label: 'Nintendo Switch', value: 'switch' },
  { label: 'iOS', value: 'ios' },
  { label: 'Android', value: 'android' },
  { label: 'Web browser', value: 'web' },
  { label: 'Other', value: 'other' },
];

function fieldsForType(type: PostType, hasCodeBlock: boolean): AnalyzerField[] {
  if (type === 'tech_support' || type === 'troubleshooting') {
    return [
      {
        name: 'platform',
        label: 'Which platform / version are you on?',
        type: 'select',
        required: true,
        options: PLATFORM_OPTIONS,
      },
      {
        name: 'steps_to_reproduce',
        label: 'What were you doing when the issue happened?',
        type: 'paragraph',
        required: true,
        helpText: 'List the steps you took, in order.',
      },
      {
        name: 'error_output',
        label: hasCodeBlock
          ? 'Anything to add to the error / log output you posted?'
          : 'Error message or log output (if any)',
        type: 'paragraph',
        required: false,
        helpText: 'Paste exact text. Write "none" if nothing was shown.',
      },
    ];
  }

  if (type === 'bug_report') {
    return [
      {
        name: 'environment',
        label: 'Environment / version',
        type: 'string',
        required: true,
        helpText: 'OS, app version, browser — whatever applies.',
      },
      {
        name: 'steps_to_reproduce',
        label: 'Steps to reproduce',
        type: 'paragraph',
        required: true,
        helpText: 'Numbered steps a stranger can follow.',
      },
      {
        name: 'expected_vs_actual',
        label: 'Expected vs. actual behavior',
        type: 'paragraph',
        required: true,
      },
    ];
  }

  if (type === 'how_to') {
    return [
      {
        name: 'goal',
        label: 'What are you ultimately trying to achieve?',
        type: 'paragraph',
        required: true,
        helpText: 'The end goal, not just the immediate task.',
      },
      {
        name: 'tried_already',
        label: 'What have you already tried?',
        type: 'paragraph',
        required: true,
      },
      {
        name: 'constraints',
        label: 'Any constraints? (budget, tools, time, skill level)',
        type: 'string',
        required: false,
      },
    ];
  }

  if (type === 'feedback') {
    return [
      {
        name: 'use_case',
        label: 'What is the use case behind this feedback?',
        type: 'paragraph',
        required: true,
      },
      {
        name: 'expected_outcome',
        label: 'What would the ideal outcome look like?',
        type: 'paragraph',
        required: true,
      },
    ];
  }

  return [
    {
      name: 'context',
      label: 'Tell us more about your post',
      type: 'paragraph',
      required: true,
      helpText: 'Background, what you have tried, what would help you most.',
    },
  ];
}

const MIN_BODY_LENGTH = 150;
const MIN_QUALITY_SCORE = 60;

export function analyzePost(title: string, body: string): AnalysisResult {
  const fullText = `${title}\n${body}`;
  const lower = fullText.toLowerCase();
  const postType = detectPostType(lower);
  const hasCodeBlock = CODE_BLOCK_RE.test(body);
  const hasUrl = URL_RE.test(body);
  const hasVersion = VERSION_RE.test(body);

  let score = 30;
  if (body.length >= MIN_BODY_LENGTH) score += 25;
  if (body.length >= 400) score += 10;
  if (hasCodeBlock) score += 20;
  if (hasUrl) score += 8;
  if (hasVersion) score += 7;
  if (title.length >= 20) score += 5;

  const isHelpType =
    postType === 'tech_support' ||
    postType === 'troubleshooting' ||
    postType === 'bug_report' ||
    postType === 'how_to';

  if (isHelpType && body.length < MIN_BODY_LENGTH) score -= 25;
  if (isHelpType && !hasCodeBlock && !hasVersion) score -= 10;

  score = Math.max(0, Math.min(100, score));
  const passed = score >= MIN_QUALITY_SCORE || !isHelpType;

  const rationale = buildRationale({
    postType,
    bodyLength: body.length,
    hasCodeBlock,
    hasUrl,
    hasVersion,
    score,
    passed,
  });

  return {
    qualityScore: score,
    passed,
    postType,
    rationale,
    missingFields: passed ? [] : fieldsForType(postType, hasCodeBlock),
  };
}

function buildRationale(args: {
  postType: PostType;
  bodyLength: number;
  hasCodeBlock: boolean;
  hasUrl: boolean;
  hasVersion: boolean;
  score: number;
  passed: boolean;
}): string {
  const reasons: string[] = [`detected_type=${args.postType}`, `body_length=${args.bodyLength}`];
  if (args.hasCodeBlock) reasons.push('has_code_block');
  if (args.hasUrl) reasons.push('has_url');
  if (args.hasVersion) reasons.push('has_version_ref');
  reasons.push(`score=${args.score}`);
  reasons.push(args.passed ? 'verdict=pass' : 'verdict=needs_context');
  return reasons.join(' · ');
}
