import type { Challenge } from "@/lib/lesson/script";

/**
 * Hook for AI feedback on a challenge attempt. Not built yet: return a short
 * message to show it under the test results. `code` maps file names to the
 * learner's code. A model API key must stay on the server, so a real version
 * should call a route of this app, not the model directly.
 */
export async function getAIFeedback(
  code: Readonly<Record<string, string>>,
  challenge: Challenge,
): Promise<string | null> {
  void code;
  void challenge;
  return null;
}
