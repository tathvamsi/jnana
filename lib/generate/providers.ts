/**
 * The model APIs the generator can use, chosen by environment variables:
 * LLM_PROVIDER (nvidia, anthropic or openai), LLM_API_KEY, LLM_MODEL,
 * LLM_BASE_URL, LLM_MAX_TOKENS.
 */
import Anthropic from "@anthropic-ai/sdk";
import type { Session } from "./lesson";

type Env = Record<string, string | undefined>;

const DEFAULT_MODEL = "claude-opus-5-5";
/** Models whose declined requests the API can retry on another model. */
const WITH_FALLBACK = /^claude-(fable-5-[12]|opus-5(-5)?|sonnet-5-5)$/;

const NVIDIA_URL = "https://integrate.api.nvidia.com/v1";
/** Short names for the NVIDIA models to choose from. The first is the default. */
export const NVIDIA_MODELS: Record<string, string> = {
  minimax: "minimaxai/minimax-m3.1-flash",
  nemotron: "nvidia/nemotron-3.5-super-vl-120b-a12b",
};

export function createSession(env: Env, system: string): Session {
  const provider = env.LLM_PROVIDER || "nvidia";
  if (provider === "anthropic") return anthropicSession(env, system);
  if (provider === "nvidia") {
    const apiKey = env.LLM_API_KEY || env.NVIDIA_API_KEY;
    if (!apiKey) {
      throw new Error(
        "Add NVIDIA_API_KEY to learning/.env (get a key at build.nvidia.com), then restart Studio. For another provider, set LLM_PROVIDER and LLM_API_KEY in learning/.env.",
      );
    }
    return chatSession(env, system, {
      apiKey,
      base: env.LLM_BASE_URL || NVIDIA_URL,
      // A short name from the list, or any full model id.
      model: NVIDIA_MODELS[env.LLM_MODEL || "minimax"] ?? env.LLM_MODEL!,
    });
  }
  if (provider === "openai") {
    if (!env.LLM_MODEL) throw new Error("Set LLM_MODEL when LLM_PROVIDER is openai.");
    return chatSession(env, system, {
      apiKey: env.LLM_API_KEY,
      base: env.LLM_BASE_URL || "https://api.openai.com/v1",
      model: env.LLM_MODEL,
    });
  }
  throw new Error(`Unknown LLM_PROVIDER "${provider}". Use nvidia, anthropic or openai.`);
}

function anthropicSession(env: Env, system: string): Session {
  // Without LLM_API_KEY the SDK uses ANTHROPIC_API_KEY or an `ant auth login` profile.
  const client = new Anthropic({
    apiKey: env.LLM_API_KEY || undefined,
    baseURL: env.LLM_BASE_URL || undefined,
  });
  const model = env.LLM_MODEL || DEFAULT_MODEL;
  const messages: Anthropic.Beta.BetaMessageParam[] = [];

  return async (content) => {
    messages.push({ role: "user", content });
    const reply = await client.beta.messages
      .stream({
        model,
        max_tokens: 64000,
        system,
        messages,
        // Effort is left to the API's default for models other than ours.
        ...(model === DEFAULT_MODEL && { output_config: { effort: "high" as const } }),
        ...(WITH_FALLBACK.test(model) && {
          betas: ["server-side-fallback-2026-07-01"],
          fallbacks: "default" as const,
        }),
      })
      .finalMessage();

    if (reply.stop_reason === "refusal") throw new Error("The model declined this request.");
    if (reply.stop_reason === "max_tokens") throw new Error("The reply was cut off.");
    // The whole reply goes back unchanged, thinking blocks included.
    messages.push({ role: "assistant", content: reply.content });
    return reply.content.map((b) => (b.type === "text" ? b.text : "")).join("");
  };
}

/** Any server with an OpenAI-style chat completions endpoint. */
function chatSession(
  env: Env,
  system: string,
  { apiKey, base, model }: { apiKey?: string; base: string; model: string },
): Session {
  const url = `${base.replace(/\/+$/, "")}/chat/completions`;
  const messages = [{ role: "system", content: system }];
  // Reasoning models spend some of this on thinking.
  const maxTokens = Number(env.LLM_MAX_TOKENS) || 16384;

  return async (content) => {
    messages.push({ role: "user", content });
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        // Local servers often need no key.
        ...(apiKey && { authorization: `Bearer ${apiKey}` }),
      },
      // Streamed, so that a slow reply does not time out.
      body: JSON.stringify({ model, messages, max_tokens: maxTokens, stream: true }),
    });
    if (response.status !== 200 || !response.body) {
      const detail = (await response.text()).slice(0, 500);
      throw new Error(`The API returned ${response.status} for ${model}: ${detail}`);
    }
    const text = await readStream(response.body);
    messages.push({ role: "assistant", content: text });
    return text;
  };
}

/** Joins the answer from a server-sent event stream, leaving out any reasoning. */
async function readStream(body: ReadableStream<Uint8Array>): Promise<string> {
  let buffer = "";
  let text = "";
  let finish: unknown;

  const read = (line: string) => {
    const data = line.startsWith("data:") ? line.slice(5).trim() : "";
    if (!data || data === "[DONE]") return;
    const event = JSON.parse(data);
    if (event.error) throw new Error(`The API failed: ${JSON.stringify(event.error)}`);
    const choice = event.choices?.[0];
    text += choice?.delta?.content ?? "";
    finish = choice?.finish_reason ?? finish;
  };

  const decoder = new TextDecoder();
  const reader = body.getReader();
  for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read()) {
    buffer += decoder.decode(chunk.value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop()!;
    lines.forEach(read);
  }
  read(buffer);

  if (finish === "length") throw new Error("The reply was cut off. Raise LLM_MAX_TOKENS.");
  // Some models put their reasoning in the answer, between think tags.
  const answer = text.replace(/^[\s\S]*<\/think>/, "").trim();
  if (!answer) throw new Error("The API reply has no text.");
  return answer;
}
