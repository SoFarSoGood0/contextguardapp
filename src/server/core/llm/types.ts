import type { AnalysisResult } from '../analyzer';

export type LlmAnalysisInput = {
  title: string;
  body: string;
  subreddit: string;
};

/**
 * Provider interface for any model that can analyze a post and return
 * a structured AnalysisResult. The mock provider implements the same
 * contract a real LLM call would, so swapping in Claude / GPT / Gemini
 * is a one-line change in {@link ./index.ts}.
 */
export type LlmProvider = {
  readonly name: string;
  analyze: (input: LlmAnalysisInput) => Promise<AnalysisResult>;
};
