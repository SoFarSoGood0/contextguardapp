import { analyzePost } from '../analyzer';
import type { LlmProvider } from './types';

/**
 * Rule-based mock that mimics LLM output. Used during development and
 * when no API key is configured. The output shape matches what a real
 * Claude/GPT call would produce, so swapping providers is non-breaking.
 */
export const mockProvider: LlmProvider = {
  name: 'mock-rule-based',
  async analyze(input) {
    return analyzePost(input.title, input.body);
  },
};
