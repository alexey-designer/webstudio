import type { PageMeta } from "@webstudio-is/sdk";

type ContentItem = {
  title: string;
  slug: string;
  category?: string;
  excerpt?: string;
  seoTitle?: string;
  seoDescription?: string;
  ogImage?: string;
  coverImage?: string;
  canonical?: string;
  publishedAt?: string;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && Array.isArray(value) === false;

const readString = (value: unknown) =>
  typeof value === "string" && value.trim() !== "" ? value.trim() : undefined;

const readItem = (value: unknown): ContentItem | undefined => {
  if (isRecord(value) === false) {
    return;
  }
  const fields = isRecord(value.frontmatter)
    ? value.frontmatter
    : isRecord(value.properties)
      ? value.properties
      : value;
  const title = readString(fields.title);
  const slug = readString(fields.slug);
  if (title === undefined || slug === undefined) {
    return;
  }
  if (fields.draft === true || fields.noIndex === true) {
    return;
  }
  return {
    title,
    slug,
    category: readString(fields.category),
    excerpt: readString(fields.excerpt),
    seoTitle: readString(fields.seoTitle),
    seoDescription: readString(fields.seoDescription),
    ogImage: readString(fields.ogImage),
    coverImage: readString(fields.coverImage),
    canonical: readString(fields.canonical),
    publishedAt: readString(fields.publishedAt),
  };
};

export const findPublishedContentItem = (
  value: unknown,
  depth = 0
): ContentItem | undefined => {
  if (depth > 6 || value == null) {
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = findPublishedContentItem(item, depth + 1);
      if (found !== undefined) {
        return found;
      }
    }
    return;
  }
  const direct = readItem(value);
  if (direct !== undefined) {
    return direct;
  }
  if (isRecord(value) === false) {
    return;
  }
  for (const nested of Object.values(value)) {
    const found = findPublishedContentItem(nested, depth + 1);
    if (found !== undefined) {
      return found;
    }
  }
};

const sitePath = (url: string | undefined) => {
  if (url === undefined || url === "") {
    return;
  }
  try {
    return new URL(url).pathname;
  } catch {
    return url.startsWith("/") ? url.split(/[?#]/)[0] : undefined;
  }
};

const scriptJson = (value: unknown) =>
  JSON.stringify(value).replaceAll("<", "\\u003c");

const compact = (value: Record<string, unknown>) =>
  Object.fromEntries(
    Object.entries(value).filter(([, entry]) => entry !== undefined)
  );

export const ContentJsonLd = ({
  url,
  pageMeta,
  resources,
}: {
  url?: string;
  pageMeta: PageMeta;
  resources: unknown;
}) => {
  if (pageMeta.excludePageFromSearch) {
    return null;
  }
  const item = findPublishedContentItem(resources);
  if (item === undefined) {
    return null;
  }
  const path = sitePath(item.canonical) ?? sitePath(url);
  const type = /blog|post|article/i.test(`${item.category ?? ""} ${path ?? ""}`)
    ? "BlogPosting"
    : "Article";
  const article = compact({
    "@context": "https://schema.org",
    "@type": type,
    headline: item.seoTitle ?? item.title,
    description: item.seoDescription ?? item.excerpt,
    datePublished: item.publishedAt,
    image: item.ogImage ?? item.coverImage ?? pageMeta.socialImageUrl,
    mainEntityOfPage: url ?? item.canonical,
  });
  const segments = (path ?? "")
    .split("/")
    .filter((segment) => segment.length > 0);
  const breadcrumbs =
    segments.length > 1
      ? {
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: segments.map((segment, index) => ({
            "@type": "ListItem",
            position: index + 1,
            name: decodeURIComponent(segment),
            item: (() => {
              const segmentPath = `/${segments.slice(0, index + 1).join("/")}`;
              if (url === undefined) {
                return segmentPath;
              }
              try {
                return new URL(segmentPath, url).href;
              } catch {
                return segmentPath;
              }
            })(),
          })),
        }
      : undefined;
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: scriptJson(article) }}
      />
      {breadcrumbs !== undefined && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: scriptJson(breadcrumbs) }}
        />
      )}
    </>
  );
};
