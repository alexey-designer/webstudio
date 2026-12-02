import { expect, test } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { ContentJsonLd, findPublishedContentItem } from "./content-json-ld";

const pageMeta = { title: "Page", custom: [] };

test("skips drafts and noindex items", () => {
  expect(
    findPublishedContentItem({
      properties: { title: "Draft", slug: "draft", draft: true },
    })
  ).toBeUndefined();
  expect(
    findPublishedContentItem({
      properties: { title: "Hidden", slug: "hidden", noIndex: true },
    })
  ).toBeUndefined();
});

test("renders Article JSON-LD and breadcrumbs on the server", () => {
  const html = renderToStaticMarkup(
    <ContentJsonLd
      url="https://example.com/notes/hello"
      pageMeta={pageMeta}
      resources={{
        post: {
          data: [
            {
              properties: {
                title: "Hello",
                slug: "hello",
                category: "notes",
                excerpt: "A note",
                seoDescription: "Search description",
                publishedAt: "2026-12-02",
              },
            },
          ],
        },
      }}
    />
  );
  expect(html).toContain('"@type":"Article"');
  expect(html).toContain('"headline":"Hello"');
  expect(html).toContain('"description":"Search description"');
  expect(html).toContain('"@type":"BreadcrumbList"');
  expect(html).toContain("https://example.com/notes/hello");
});

test("uses BlogPosting for a blog path and omits noindex pages", () => {
  const published = renderToStaticMarkup(
    <ContentJsonLd
      url="https://example.com/blog/hello"
      pageMeta={pageMeta}
      resources={{
        properties: { title: "Hello", slug: "hello", category: "blog" },
      }}
    />
  );
  expect(published).toContain('"@type":"BlogPosting"');
  const hidden = renderToStaticMarkup(
    <ContentJsonLd
      url="https://example.com/blog/hello"
      pageMeta={{ ...pageMeta, excludePageFromSearch: true }}
      resources={{
        properties: { title: "Hello", slug: "hello", category: "blog" },
      }}
    />
  );
  expect(hidden).toBe("");
});
