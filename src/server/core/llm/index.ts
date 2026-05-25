import { mockProvider } from './mock-provider';
import { createClaudeProvider } from './claude-provider';
import type { LlmProvider } from './types';

export type { LlmProvider, LlmAnalysisInput } from './types';

/**
 * Returns the active LLM provider for ContextGuard.
 *
 * - When `CONTEXTGUARD_CLAUDE_KEY` is set, the real Claude provider is used
 *   (requires `api.anthropic.com` in `permissions.http.domains`).
 * - Otherwise the rule-based mock provider runs. The mock has the same
 *   output contract as Claude, so feature work is unblocked without an
 *   API key, and swap-in is automatic the moment the env var appears.
 */
export function getLlmProvider(): LlmProvider {
  const apiKey = process.env.CONTEXTGUARD_CLAUDE_KEY;
  if (apiKey) {
    return createClaudeProvider({ apiKey });
  }
  return mockProvider;
}
