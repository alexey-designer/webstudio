import { expect, test } from "vitest";
import {
  defaultOpenRouterModel,
  generateCmsText,
  openRouterBaseUrl,
  parseGeneratedCmsText,
} from "./openrouter.server";

test("parses a fenced JSON completion", () => {
  expect(
    parseGeneratedCmsText(
      '```json\n{"body":"Hello","seoTitle":"Hello","seoDescription":"A hello page","excerpt":"Hello there."}\n```'
    )
  ).toEqual({
    body: "Hello",
    seoTitle: "Hello",
    seoDescription: "A hello page",
    excerpt: "Hello there.",
  });
});

test("posts to the OpenRouter OpenAI-compatible endpoint", async () => {
  const calls: Array<{ url: string; authorization: string; model: string }> =
    [];
  const fetchImpl: typeof fetch = async (input, init) => {
    const body = JSON.parse(String(init?.body)) as { model: string };
    const headers = new Headers(init?.headers);
    calls.push({
      url: String(input),
      authorization: headers.get("Authorization") ?? "",
      model: body.model,
    });
    return new Response(
      JSON.stringify({
        choices: [
          {
            message: {
              content: JSON.stringify({
                body: "Body",
                seoTitle: "Title",
                seoDescription: "Description",
                excerpt: "Excerpt.",
              }),
            },
          },
        ],
      })
    );
  };

  await expect(
    generateCmsText({
      apiKey: "secret-key",
      input: { title: "Post" },
      fetchImpl,
    })
  ).resolves.toMatchObject({ seoTitle: "Title" });
  expect(calls).toEqual([
    {
      url: `${openRouterBaseUrl}/chat/completions`,
      authorization: "Bearer secret-key",
      model: defaultOpenRouterModel,
    },
  ]);
});

test("refuses to call OpenRouter without a key", async () => {
  await expect(
    generateCmsText({ apiKey: "  ", input: { title: "Post" } })
  ).rejects.toThrow("OPENROUTER_API_KEY is not set");
});
