const frontmatterPattern = /^(\uFEFF?)---\r?\n[\s\S]*?\r?\n---/;

export const readMarkdownBody = (source: string) => {
  const match = frontmatterPattern.exec(source);
  if (match === null) {
    return source.replace(/^\uFEFF?/, "");
  }
  return source.slice(match[0].length).replace(/^(?:\r?\n)+/, "");
};

/** Replaces the Markdown body and leaves the existing frontmatter block in place. */
export const replaceMarkdownBody = (source: string, body: string) => {
  const match = frontmatterPattern.exec(source);
  const normalized = `${body.replace(/^\n+/, "").replace(/\s*$/, "")}\n`;
  if (match === null) {
    return normalized;
  }
  return `${match[0]}\n\n${normalized}`;
};

export type GeneratedCmsFields = {
  body: string;
  seoTitle: string;
  seoDescription: string;
  excerpt: string;
};

/** Fills SEO fields. The caller saves the file. */
export const applyGeneratedCmsFields = ({
  values,
  generated,
}: {
  values: Readonly<Record<string, unknown>>;
  generated: GeneratedCmsFields;
}) => ({
  values: {
    ...values,
    seoTitle: generated.seoTitle,
    seoDescription: generated.seoDescription,
    excerpt: generated.excerpt,
  },
  body: generated.body,
});
