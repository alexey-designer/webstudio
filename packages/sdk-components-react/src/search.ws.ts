import { SearchIcon } from "@webstudio-is/icons/svg";
import type { WsComponentMeta } from "@webstudio-is/sdk";
import { div } from "@webstudio-is/sdk/normalize.css";
import { props } from "./__generated__/search.props";

export const meta: WsComponentMeta = {
  category: "general",
  label: "Search",
  description:
    "Filters searchable content from search-index.json with fuse.js and links to each item.",
  icon: SearchIcon,
  order: 7,
  contentModel: {
    category: "instance",
    children: [],
  },
  presetStyle: {
    div,
  },
  initialProps: ["indexUrl"],
  props: {
    ...props,
    indexUrl: {
      type: "string",
      control: "text",
      required: false,
      defaultValue: "/search-index.json",
      label: "Index URL",
      description: "Published search-index.json. The index is loaded once.",
    },
  },
};
