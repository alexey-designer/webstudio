import type { PropMeta } from "@webstudio-is/sdk";

export const props: Record<string, PropMeta> = {
  indexUrl: {
    required: false,
    control: "text",
    type: "string",
    description: "URL of search-index.json",
  },
};
