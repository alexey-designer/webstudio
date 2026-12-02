export type ContentPublicationDocument = {
  path?: string;
  extension?: string;
  name?: string;
  excerpt?: string;
  properties?: unknown;
};

export type SearchIndexItem = {
  title: string;
  category: string;
  tags: string[];
  excerpt: string;
  slug: string;
  url: string;
};

export type ContentSitemapEntry = {
  path: string;
  lastModified?: string;
};

const markdownExtensions = new Set(["md", "mdx"]);

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && Array.isArray(value) === false;

const readString = (value: unknown) =>
  typeof value === "string" ? value.trim() : "";

const readTags = (value: unknown) => {
  if (Array.isArray(value)) {
    return value.flatMap((item) => {
      const tag = readString(item);
      return tag === "" ? [] : [tag];
    });
  }
  return readString(value)
    .split(",")
    .map((tag) => tag.trim())
    .filter((tag) => tag !== "");
};

const slugFromPath = (path: string | undefined) => {
  const file = path?.split("/").pop() ?? "";
  return file.replace(/\.(md|mdx)$/i, "");
};

const sitePath = (canonical: string) => {
  if (canonical.startsWith("/")) {
    return canonical.split(/[?#]/)[0] || "/";
  }
  if (canonical.startsWith("http://") || canonical.startsWith("https://")) {
    try {
      return new URL(canonical).pathname || "/";
    } catch {
      return;
    }
  }
};

const publishedDate = (value: string) =>
  /^\d{4}-\d{2}-\d{2}/.test(value) ? value.slice(0, 10) : undefined;

const matchPrerenderPath = (slug: string, paths: readonly string[]) => {
  const matches = paths.filter((path) => {
    let decoded = path;
    try {
      decoded = decodeURIComponent(path);
    } catch {
      decoded = path;
    }
    return decoded === `/${slug}` || decoded.endsWith(`/${slug}`);
  });
  matches.sort((left, right) => left.length - right.length);
  return matches[0];
};

export const buildContentPublication = ({
  documents,
  prerenderPaths,
}: {
  documents: readonly ContentPublicationDocument[];
  prerenderPaths: readonly string[];
}) => {
  const searchIndex: SearchIndexItem[] = [];
  const sitemap: ContentSitemapEntry[] = [];
  const seen = new Set<string>();
  for (const document of documents) {
    const extension = document.extension?.toLowerCase() ?? "";
    if (markdownExtensions.has(extension) === false) {
      continue;
    }
    const properties = isRecord(document.properties) ? document.properties : {};
    if (properties.draft === true || properties.noIndex === true) {
      continue;
    }
    const slug = readString(properties.slug) || slugFromPath(document.path);
    const title = readString(properties.title) || slug;
    if (slug === "" || title === "") {
      continue;
    }
    const url =
      sitePath(readString(properties.canonical)) ??
      matchPrerenderPath(slug, prerenderPaths) ??
      `/${encodeURIComponent(slug)}`;
    if (seen.has(url)) {
      continue;
    }
    seen.add(url);
    const item: SearchIndexItem = {
      title,
      category: readString(properties.category),
      tags: readTags(properties.tags),
      excerpt: readString(properties.excerpt) || readString(document.excerpt),
      slug,
      url,
    };
    sitemap.push({
      path: url,
      lastModified: publishedDate(readString(properties.publishedAt)),
    });
    if (properties.searchable === true) {
      searchIndex.push(item);
    }
  }
  return { searchIndex, sitemap };
};

export const renderSitemapXml = (
  entries: readonly { path: string; lastModified: string }[]
) => {
  const urls = entries
    .map(
      (entry) => `  <url>
    <loc>${entry.path}</loc>
    <lastmod>${entry.lastModified}</lastmod>
  </url>`
    )
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`;
};

export const renderRobotsTxt = () => `User-agent: *
Disallow: /api/

Sitemap: /sitemap.xml
`;
