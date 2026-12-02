import { expect, test } from "vitest";
import {
  applyGeneratedCmsFields,
  readMarkdownBody,
  replaceMarkdownBody,
} from "./cms-generate";

test("reads and replaces the body without dropping frontmatter", () => {
  const source = "---\ntitle: Hello\n---\n\nOld body\n";
  expect(readMarkdownBody(source)).toBe("Old body\n");
  expect(replaceMarkdownBody(source, "New body")).toBe(
    "---\ntitle: Hello\n---\n\nNew body\n"
  );
});

test("puts generated SEO fields into the form and leaves saving to the caller", () => {
  expect(
    applyGeneratedCmsFields({
      values: { title: "Hello", slug: "hello" },
      generated: {
        body: "Paragraph",
        seoTitle: "Hello SEO",
        seoDescription: "A description",
        excerpt: "Short.",
      },
    })
  ).toEqual({
    values: {
      title: "Hello",
      slug: "hello",
      seoTitle: "Hello SEO",
      seoDescription: "A description",
      excerpt: "Short.",
    },
    body: "Paragraph",
  });
});
