import {
  forwardRef,
  useEffect,
  useMemo,
  useState,
  type ComponentProps,
} from "react";
import Fuse from "fuse.js";

export const defaultTag = "div";

type SearchIndexItem = {
  title: string;
  category: string;
  tags: string[];
  excerpt: string;
  slug: string;
  url: string;
};

const isItem = (value: unknown): value is SearchIndexItem => {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const item = value as Partial<SearchIndexItem>;
  return (
    typeof item.title === "string" &&
    typeof item.category === "string" &&
    Array.isArray(item.tags) &&
    typeof item.excerpt === "string" &&
    typeof item.slug === "string" &&
    typeof item.url === "string"
  );
};

const indexes = new Map<string, Promise<SearchIndexItem[]>>();

const loadSearchIndex = (indexUrl: string) => {
  const cached = indexes.get(indexUrl);
  if (cached !== undefined) {
    return cached;
  }
  const request = fetch(indexUrl)
    .then(async (response) => {
      if (response.ok === false) {
        throw new Error(`Search index request failed (${response.status})`);
      }
      const payload: unknown = await response.json();
      return Array.isArray(payload) ? payload.filter(isItem) : [];
    })
    .catch((error: unknown) => {
      indexes.delete(indexUrl);
      throw error;
    });
  indexes.set(indexUrl, request);
  return request;
};

type Props = Omit<ComponentProps<typeof defaultTag>, "children"> & {
  indexUrl?: string;
};

export const Search = forwardRef<HTMLDivElement, Props>(
  ({ indexUrl = "/search-index.json", ...props }, ref) => {
    const [items, setItems] = useState<SearchIndexItem[]>([]);
    const [query, setQuery] = useState("");
    const [category, setCategory] = useState("");
    const [tag, setTag] = useState("");
    const [status, setStatus] = useState("Loading search…");

    useEffect(() => {
      let cancelled = false;
      setStatus("Loading search…");
      void loadSearchIndex(indexUrl)
        .then((next) => {
          if (cancelled === false) {
            setItems(next);
            setStatus("");
          }
        })
        .catch(() => {
          if (cancelled === false) {
            setItems([]);
            setStatus("Search is available on the published site.");
          }
        });
      return () => {
        cancelled = true;
      };
    }, [indexUrl]);

    const categories = useMemo(
      () =>
        [...new Set(items.map((item) => item.category).filter(Boolean))].sort(),
      [items]
    );
    const tags = useMemo(
      () =>
        [...new Set(items.flatMap((item) => item.tags).filter(Boolean))].sort(),
      [items]
    );
    const filtered = useMemo(
      () =>
        items.filter(
          (item) =>
            (category === "" || item.category === category) &&
            (tag === "" || item.tags.includes(tag))
        ),
      [items, category, tag]
    );
    const results = useMemo(() => {
      const trimmed = query.trim();
      if (trimmed === "") {
        return filtered.slice(0, 20);
      }
      return new Fuse(filtered, {
        keys: ["title", "excerpt", "tags", "category", "slug"],
        threshold: 0.4,
      })
        .search(trimmed)
        .slice(0, 20)
        .map((result) => result.item);
    }, [filtered, query]);

    return (
      <div {...props} ref={ref}>
        <form
          role="search"
          onSubmit={(event) => event.preventDefault()}
          style={{ display: "grid", gap: 8 }}
        >
          <input
            type="search"
            aria-label="Search"
            value={query}
            placeholder="Search"
            onChange={(event) => setQuery(event.target.value)}
          />
          {categories.length > 0 && (
            <select
              aria-label="Category"
              value={category}
              onChange={(event) => setCategory(event.target.value)}
            >
              <option value="">All categories</option>
              {categories.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          )}
          {tags.length > 0 && (
            <div
              role="group"
              aria-label="Tags"
              style={{ display: "flex", gap: 8, flexWrap: "wrap" }}
            >
              <button
                type="button"
                aria-pressed={tag === ""}
                onClick={() => setTag("")}
              >
                All tags
              </button>
              {tags.map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={tag === value}
                  onClick={() => setTag(value)}
                >
                  {value}
                </button>
              ))}
            </div>
          )}
        </form>
        {status !== "" ? (
          <p role="status">{status}</p>
        ) : (
          <ul>
            {results.map((item) => (
              <li key={`${item.slug}-${item.url}`}>
                <a href={item.url}>{item.title}</a>
                {item.excerpt !== "" && <p>{item.excerpt}</p>}
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  }
);

Search.displayName = "Search";
