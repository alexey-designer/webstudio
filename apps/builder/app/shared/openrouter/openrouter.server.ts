/**
 * OpenRouter chat completions. OpenRouter's API is OpenAI-compatible, so this
 * client posts to that base URL instead of adding a second provider SDK.
 *
 * The builder has no streaming chat agent left to retarget. CMS generation is
 * the call that uses this client.
 */
export const openRouterBaseUrl = "https://openrouter.ai/api/v1";

/** Current Claude Sonnet on OpenRouter: https://openrouter.ai/anthropic/claude-sonnet-5.5 */
export const defaultOpenRouterModel = "anthropic/claude-sonnet-5.5";

export type GeneratedCmsText = {
  body: string;
  seoTitle: string;
  seoDescription: string;
  excerpt: string;
};

export type CmsGenerationInput = {
  title?: string;
  category?: string;
  tags?: string;
  notes?: string;
};

const readString = (value: unknown) =>
  typeof value === "string" ? value.trim() : "";

export const parseGeneratedCmsText = (content: string): GeneratedCmsText => {
  const trimmed = content
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "");
  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch (error) {
    throw new Error("OpenRouter did not return JSON", { cause: error });
  }
  if (typeof parsed !== "object" || parsed === null) {
    throw new Error("OpenRouter did not return a JSON object");
  }
  const record = parsed as Record<string, unknown>;
  const generated = {
    body: readString(record.body),
    seoTitle: readString(record.seoTitle),
    seoDescription: readString(record.seoDescription),
    excerpt: readString(record.excerpt),
  };
  if (
    generated.body === "" ||
    generated.seoTitle === "" ||
    generated.seoDescription === "" ||
    generated.excerpt === ""
  ) {
    throw new Error(
      "OpenRouter JSON must include body, seoTitle, seoDescription, and excerpt"
    );
  }
  return generated;
};

const readMessageContent = (content: unknown) => {
  if (typeof content === "string") {
    return content;
  }
  if (Array.isArray(content) === false) {
    return "";
  }
  return content
    .map((part) => {
      if (typeof part === "string") {
        return part;
      }
      if (
        typeof part === "object" &&
        part !== null &&
        "text" in part &&
        typeof part.text === "string"
      ) {
        return part.text;
      }
      return "";
    })
    .join("");
};

export const generateCmsText = async ({
  apiKey,
  model = defaultOpenRouterModel,
  input,
  fetchImpl = fetch,
}: {
  apiKey: string;
  model?: string;
  input: CmsGenerationInput;
  fetchImpl?: typeof fetch;
}): Promise<GeneratedCmsText> => {
  const key = apiKey.trim();
  if (key === "") {
    throw new Error("OPENROUTER_API_KEY is not set");
  }
  const response = await fetchImpl(`${openRouterBaseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: model.trim() || defaultOpenRouterModel,
      reasoning: { effort: "low" },
      messages: [
        {
          role: "system",
          content:
            "You write one website content item. Reply with a single JSON object and no markdown fence. Keys: body (Markdown, no YAML frontmatter), seoTitle (max 60 characters), seoDescription (max 160 characters), excerpt (one or two sentences).",
        },
        {
          role: "user",
          content: JSON.stringify({
            title: input.title ?? "",
            category: input.category ?? "",
            tags: input.tags ?? "",
            notes: input.notes ?? "",
          }),
        },
      ],
    }),
  });
  if (response.ok === false) {
    throw new Error(`OpenRouter request failed (${response.status})`);
  }
  const payload: unknown = await response.json();
  const message =
    typeof payload === "object" &&
    payload !== null &&
    "choices" in payload &&
    Array.isArray(payload.choices)
      ? payload.choices[0]
      : undefined;
  const content =
    typeof message === "object" &&
    message !== null &&
    "message" in message &&
    typeof message.message === "object" &&
    message.message !== null &&
    "content" in message.message
      ? readMessageContent(message.message.content)
      : "";
  if (content.trim() === "") {
    throw new Error("OpenRouter returned an empty completion");
  }
  return parseGeneratedCmsText(content);
};
