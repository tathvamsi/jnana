import { afterEach, describe, expect, test, vi } from "vitest";
import { createSession } from "./providers";

const event = (delta: object, finish: string | null = null) =>
  `data: ${JSON.stringify({ choices: [{ delta, finish_reason: finish }] })}\n\n`;

/** Serves each stream in turn, cut into small chunks to split lines. */
function serve(...streams: string[]) {
  const fetch = vi.fn(async (url: string, init: RequestInit) => {
    void url;
    void init;
    const bytes = new TextEncoder().encode(streams.shift()!);
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        for (let i = 0; i < bytes.length; i += 7) controller.enqueue(bytes.slice(i, i + 7));
        controller.close();
      },
    });
    return new Response(body);
  });
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

afterEach(() => vi.unstubAllGlobals());

describe("nvidia provider", () => {
  const env = { NVIDIA_API_KEY: "key" };

  test("is the default and keeps the conversation, without reasoning", async () => {
    const fetch = serve(
      event({ reasoning_content: "hmm" }) +
        event({ content: "<think>{x}</think>one " }) +
        event({ content: "🎉" }, "stop") +
        "data: [DONE]\n\n",
      event({ content: "two" }, "stop"),
    );
    const session = createSession(env, "system");
    expect(await session("a")).toBe("one 🎉");
    expect(await session("b")).toBe("two");

    const [url, init] = fetch.mock.calls[1];
    expect(url).toBe("https://integrate.api.nvidia.com/v1/chat/completions");
    expect(init.headers).toMatchObject({ authorization: "Bearer key" });
    const sent = JSON.parse(init.body as string);
    expect(sent).toMatchObject({ model: "minimaxai/minimax-m3.1-flash", stream: true });
    expect(sent.messages.map((m: { content: string }) => m.content)).toEqual([
      "system",
      "a",
      "one 🎉",
      "b",
    ]);
  });

  test.each([
    ["nemotron", "nvidia/nemotron-3.5-super-vl-120b-a12b"],
    ["some/other-model", "some/other-model"],
  ])("takes the model %s", async (name, id) => {
    const fetch = serve(event({ content: "ok" }, "stop"));
    await createSession({ ...env, LLM_MODEL: name }, "s")("a");
    expect(JSON.parse(fetch.mock.calls[0][1].body as string).model).toBe(id);
  });

  test.each([
    ["a cut-off reply", event({ content: "{" }, "length"), "cut off"],
    ["an empty reply", event({ reasoning_content: "hmm" }, "stop"), "no text"],
    ["an error event", 'data: {"error":{"message":"busy"}}\n\n', "busy"],
  ])("fails on %s", async (_name, stream, message) => {
    serve(stream);
    await expect(createSession(env, "s")("a")).rejects.toThrow(message);
  });

  test("asks for a key", () => {
    expect(() => createSession({}, "s")).toThrow("NVIDIA_API_KEY");
  });
});
