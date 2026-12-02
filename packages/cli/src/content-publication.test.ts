import { expect, test } from "vitest";
import { buildContentPublication } from "./content-publication";

test("indexes searchable items and omits drafts and noindex from the sitemap", () => {
  const publication = buildContentPublication({
    prerenderPaths: ["/blog/hello", "/blog/hidden", "/blog/draft"],
    documents: [
      {
        extension: "mdx",
        path: "blog/hello.mdx",
        properties: {
          title: "Hello",
          slug: "hello",
          category: "notes",
          tags: "design, cms",
          excerpt: "A hello",
          searchable: true,
          publishedAt: "2026-12-02T00:00:00.000Z",
        },
      },
      {
        extension: "md",
        path: "blog/hidden.md",
        properties: {
          title: "Hidden",
          slug: "hidden",
          searchable: true,
          noIndex: true,
        },
      },
      {
        extension: "mdx",
        path: "blog/draft.mdx",
        properties: {
          title: "Draft",
          slug: "draft",
          draft: true,
          searchable: true,
        },
      },
      {
        extension: "json",
        path: "blog/collection.json",
        properties: { title: "Config", slug: "collection", searchable: true },
      },
    ],
  });

  expect(publication.searchIndex).toEqual([
    {
      title: "Hello",
      category: "notes",
      tags: ["design", "cms"],
      excerpt: "A hello",
      slug: "hello",
      url: "/blog/hello",
    },
  ]);
  expect(publication.sitemap).toEqual([
    { path: "/blog/hello", lastModified: "2026-12-02" },
  ]);
});

test("uses a canonical path when the item is not on a dynamic page", () => {
  const publication = buildContentPublication({
    prerenderPaths: [],
    documents: [
      {
        extension: "md",
        path: "cases/alpha.md",
        properties: {
          title: "Alpha",
          slug: "alpha",
          canonical: "https://example.com/work/alpha",
          searchable: true,
        },
      },
    ],
  });
  expect(publication.searchIndex[0]?.url).toBe("/work/alpha");
});
