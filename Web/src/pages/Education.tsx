import { API_URL, authHeaders } from "../config";
import PageHero from "../components/PageHero";
import learnHeroImg from "../assets/images/farm2.jpeg";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import Comments from "../components/Comments";
import { useUser } from "../UserContext";

const CONTENTS_API = `${API_URL}/api/education/contents/`;

interface Content {
  id: number;
  title: string;
  type: "article" | "youtube";
  url_or_text: string;
  description: string;
  thumbnail?: string;
  author: { id: number; username: string; name: string } | null;
  status: "approved" | "pending" | "rejected";
  moderation_note: string;
  comments_count: number;
  likes_count: number;
  liked: boolean;
  created_at: string;
}

// Instagram-style heart: outline, or filled red when liked
function HeartIcon({
  filled,
  className = "h-6 w-6",
}: {
  filled: boolean;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      aria-hidden="true"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth={filled ? 0 : 1.8}
    >
      <path
        strokeLinejoin="round"
        d="M12 20.7s-7.5-4.6-9.6-9.3C1 8.2 3 4.5 6.6 4.5c2.1 0 3.6 1.2 5.4 3.3 1.8-2.1 3.3-3.3 5.4-3.3 3.6 0 5.6 3.7 4.2 6.9-2.1 4.7-9.6 9.3-9.6 9.3z"
      />
    </svg>
  );
}

function CommentIcon({ className = "h-6 w-6" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinejoin="round"
    >
      <path d="M20.5 11.5a8.5 8.5 0 0 1-12.6 7.4L3.5 20.5l1.6-4.3A8.5 8.5 0 1 1 20.5 11.5z" />
    </svg>
  );
}

// Paper plane, like Instagram's share button
function ShareIcon({ className = "h-6 w-6" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinejoin="round"
    >
      <path d="M21.5 3 10 13.5M21.5 3l-7 18-4.5-7.5L2.5 9.5z" />
    </svg>
  );
}

const countLabel = (n: number, word: string) =>
  `${n.toLocaleString()} ${word}${n === 1 ? "" : "s"}`;

// Address of a single post; opening it shows that post
const postLink = (id: number) =>
  `${window.location.origin}/education?post=${id}`;

// Copy text, also on plain-http pages where the Clipboard API is unavailable
async function copyText(text: string) {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const area = document.createElement("textarea");
  area.value = text;
  area.style.position = "fixed";
  area.style.opacity = "0";
  document.body.appendChild(area);
  area.select();
  const ok = document.execCommand("copy");
  area.remove();
  if (!ok) throw new Error("copy failed");
}

// Filter choices; the values match the API's query parameters
const TYPE_OPTIONS = [
  { value: "", label: "All" },
  { value: "article", label: "Articles" },
  { value: "video", label: "Videos" },
];
const PERIOD_OPTIONS = [
  { value: "", label: "Any time" },
  { value: "week", label: "Past week" },
  { value: "month", label: "Past month" },
  { value: "year", label: "Past year" },
  { value: "custom", label: "Choose dates" },
];
const SORT_OPTIONS = [
  { value: "", label: "Newest first" },
  { value: "oldest", label: "Oldest first" },
  { value: "comments", label: "Most discussed" },
  { value: "likes", label: "Most liked" },
  { value: "title", label: "Title A–Z" },
];
const FILTER_KEYS = ["q", "type", "period", "from", "to", "sort", "mine"];

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

const emptyForm = {
  title: "",
  type: "article" as "article" | "youtube",
  url_or_text: "",
  description: "",
};
const MAX_DESCRIPTION = 2000;

// Turn a DRF error response into one readable message
const errorMessage = (data: unknown) => {
  if (!data || typeof data !== "object")
    return "Could not publish. Please try again.";
  return Object.values(data as Record<string, unknown>)
    .flat()
    .map(String)
    .join(" ");
};

export default function Education() {
  const { user } = useUser();
  const [contents, setContents] = useState<Content[]>([]);
  const [newContent, setNewContent] = useState(emptyForm);
  const [thumbnailFile, setThumbnailFile] = useState<File | null>(null);
  const [activeContent, setActiveContent] = useState<Content | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const [heartBurst, setHeartBurst] = useState(false);
  const navigate = useNavigate();

  // Filters live in the address bar, so a filtered view can be shared or bookmarked
  const [searchParams, setSearchParams] = useSearchParams();
  const type = searchParams.get("type") ?? "";
  const period = searchParams.get("period") ?? "";
  const dateFrom = searchParams.get("from") ?? "";
  const dateTo = searchParams.get("to") ?? "";
  const sort = searchParams.get("sort") ?? "";
  const mine = searchParams.get("mine") === "1";
  const [search, setSearch] = useState(searchParams.get("q") ?? "");
  const filtersActive = FILTER_KEYS.some((k) => searchParams.get(k));

  const setFilter = useCallback(
    (key: string, value: string) =>
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (value) next.set(key, value);
          else next.delete(key);
          if (key === "period" && value !== "custom") {
            next.delete("from");
            next.delete("to");
          }
          return next;
        },
        { replace: true },
      ),
    [setSearchParams],
  );

  // Search after a short pause in typing
  useEffect(() => {
    const timer = setTimeout(() => setFilter("q", search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search, setFilter]);

  const clearFilters = () => {
    setSearch("");
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        FILTER_KEYS.forEach((k) => next.delete(k));
        return next;
      },
      { replace: true },
    );
  };

  const query = new URLSearchParams();
  if (searchParams.get("q")) query.set("search", searchParams.get("q")!);
  if (type) query.set("type", type);
  if (period && period !== "custom") query.set("period", period);
  if (period === "custom" && dateFrom) query.set("date_from", dateFrom);
  if (period === "custom" && dateTo) query.set("date_to", dateTo);
  if (sort) query.set("sort", sort);
  if (mine && user) query.set("mine", "1");
  const queryString = query.toString();

  // Only the author or an admin can delete a post
  const canManage = (c: Content) =>
    !!user && (user.is_staff || c.author?.id === user.id);

  // Ignore answers to older requests when filters change quickly
  const latestRequest = useRef(0);
  const fetchContents = useCallback(async () => {
    const request = ++latestRequest.current;
    setLoading(true);
    try {
      const res = await fetch(
        `${CONTENTS_API}${queryString ? `?${queryString}` : ""}`,
        { headers: authHeaders() },
      );
      if (res.ok && request === latestRequest.current) {
        setContents(await res.json());
      }
    } finally {
      if (request === latestRequest.current) setLoading(false);
    }
  }, [queryString]);

  useEffect(() => {
    fetchContents();
  }, [fetchContents, user]);

  const closeForm = () => {
    setShowForm(false);
    setFormError(null);
  };

  const addContent = async () => {
    setFormError(null);
    if (!newContent.title.trim() || !newContent.url_or_text.trim()) {
      setFormError("Add a title and the article text or YouTube link.");
      return;
    }

    const formData = new FormData();
    formData.append("title", newContent.title);
    formData.append("type", newContent.type);
    formData.append("url_or_text", newContent.url_or_text);
    if (newContent.type === "youtube" && newContent.description.trim()) {
      formData.append("description", newContent.description.trim());
    }
    if (thumbnailFile && newContent.type === "article") {
      formData.append("thumbnail", thumbnailFile);
    }

    setPublishing(true);
    try {
      const res = await fetch(CONTENTS_API, {
        method: "POST",
        headers: authHeaders(),
        body: formData,
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setFormError(errorMessage(data));
        return;
      }
      await fetchContents();
      setNewContent(emptyForm);
      setThumbnailFile(null);
      closeForm();
      setNotice(
        data?.status === "approved"
          ? "Your post is published."
          : "Thanks! Your post was submitted and will appear once an admin approves it.",
      );
    } finally {
      setPublishing(false);
    }
  };

  const deleteContent = async (id: number) => {
    if (!window.confirm("Delete this post and its comments?")) return;
    const res = await fetch(`${CONTENTS_API}${id}/`, {
      method: "DELETE",
      headers: authHeaders(),
    });
    if (res.ok) {
      await fetchContents();
      closePost();
    }
  };

  // Keep the card's comment count in sync with the open post
  const activeId = activeContent?.id;
  const handleCountChange = useCallback(
    (count: number) =>
      setContents((list) =>
        list.map((c) =>
          c.id === activeId ? { ...c, comments_count: count } : c,
        ),
      ),
    [activeId],
  );

  const embedUrl = (url: string) => url.replace("watch?v=", "embed/");

  // The open post lives in the address bar (?post=12), so its link can be shared
  const postParam = searchParams.get("post");
  const openPost = (c: Content) => {
    setActiveContent(c);
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set("post", String(c.id));
      return next;
    });
  };
  const closePost = () => {
    setActiveContent(null);
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.delete("post");
        return next;
      },
      { replace: true },
    );
  };

  // Open a post from a shared link, or close it when going back
  useEffect(() => {
    if (!postParam) {
      setActiveContent(null);
      return;
    }
    if (activeContent && String(activeContent.id) === postParam) return;
    const listed = contents.find((c) => String(c.id) === postParam);
    if (listed) {
      setActiveContent(listed);
      return;
    }
    let cancelled = false;
    fetch(`${CONTENTS_API}${encodeURIComponent(postParam)}/`, {
      headers: authHeaders(),
    })
      .then(async (res) => {
        if (cancelled) return;
        if (res.ok) setActiveContent(await res.json());
        else {
          setToast("That post is no longer available.");
          closePost();
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [postParam, contents, user]);

  // Short message at the bottom of the screen
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 2500);
    return () => clearTimeout(timer);
  }, [toast]);

  const updatePost = (id: number, change: (c: Content) => Content) => {
    setContents((list) => list.map((c) => (c.id === id ? change(c) : c)));
    setActiveContent((c) => (c && c.id === id ? change(c) : c));
  };

  const toggleLike = async (c: Content) => {
    if (!user) {
      navigate("/login", { state: { from: `/education?post=${c.id}` } });
      return;
    }
    if (c.status !== "approved") return;
    // Show the change straight away, then match what the server says
    updatePost(c.id, (p) => ({
      ...p,
      liked: !p.liked,
      likes_count: p.likes_count + (p.liked ? -1 : 1),
    }));
    try {
      const res = await fetch(`${CONTENTS_API}${c.id}/like/`, {
        method: "POST",
        headers: authHeaders(),
      });
      if (!res.ok) throw new Error();
      const data = await res.json();
      updatePost(c.id, (p) => ({
        ...p,
        liked: data.liked,
        likes_count: data.likes_count,
      }));
    } catch {
      updatePost(c.id, () => c);
      setToast("Could not update the like. Please try again.");
    }
  };

  // Double-tap the post to like it, like Instagram (never unlikes)
  const doubleTapLike = (c: Content) => {
    if (!user || c.status !== "approved") return;
    setHeartBurst(true);
    setTimeout(() => setHeartBurst(false), 700);
    if (!c.liked) toggleLike(c);
  };

  // Phones open the share sheet (WhatsApp, SMS…); elsewhere the link is copied
  const sharePost = async (c: Content) => {
    const url = postLink(c.id);
    if (navigator.share) {
      try {
        await navigator.share({
          title: c.title,
          text: `${c.title} on AgroSmart`,
          url,
        });
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
      }
    }
    try {
      await copyText(url);
      setToast("Link copied");
    } catch {
      setToast(`Copy this link: ${url}`);
    }
  };

  return (
    <div>
      <PageHero
        image={learnHeroImg}
        title="Agriculture Education"
        subtitle="Articles and videos on better farming practices."
      >
        {user ? (
          <button
            onClick={() => {
              setNotice(null);
              setShowForm(true);
            }}
            className="btn-primary"
          >
            Add content
          </button>
        ) : (
          <Link
            to="/login"
            state={{ from: `/education${window.location.search}` }}
            className="btn-secondary"
          >
            Log in to share content
          </Link>
        )}
      </PageHero>
      <div className="page">
        {notice && (
          <p className="alert-success mb-6 flex items-center justify-between gap-4">
            {notice}
            <button
              onClick={() => setNotice(null)}
              className="text-xs font-semibold"
            >
              Dismiss
            </button>
          </p>
        )}
        {/* Filters */}
        <div className="mb-8 space-y-3">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
            <input
              type="search"
              placeholder="Search by title, description or author"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="input lg:max-w-sm"
              aria-label="Search posts"
            />
            <div
              className="flex gap-1 rounded-full border border-stone-200 bg-white p-1"
              role="group"
              aria-label="Post type"
            >
              {TYPE_OPTIONS.map((o) => (
                <button
                  key={o.value}
                  onClick={() => setFilter("type", o.value)}
                  aria-pressed={type === o.value}
                  className={`flex-1 rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
                    type === o.value
                      ? "bg-primary text-white"
                      : "text-stone-600 hover:bg-stone-100"
                  }`}
                >
                  {o.label}
                </button>
              ))}
            </div>
            <select
              value={period}
              onChange={(e) => setFilter("period", e.target.value)}
              className="input lg:w-44"
              aria-label="Date posted"
            >
              {PERIOD_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
            <select
              value={sort}
              onChange={(e) => setFilter("sort", e.target.value)}
              className="input lg:w-44"
              aria-label="Sort by"
            >
              {SORT_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-3 text-sm">
            {period === "custom" && (
              <div className="flex flex-wrap items-center gap-2">
                <label htmlFor="date-from" className="text-stone-600">
                  From
                </label>
                <input
                  id="date-from"
                  type="date"
                  value={dateFrom}
                  max={dateTo || undefined}
                  onChange={(e) => setFilter("from", e.target.value)}
                  className="input w-auto py-1.5"
                />
                <label htmlFor="date-to" className="text-stone-600">
                  to
                </label>
                <input
                  id="date-to"
                  type="date"
                  value={dateTo}
                  min={dateFrom || undefined}
                  onChange={(e) => setFilter("to", e.target.value)}
                  className="input w-auto py-1.5"
                />
              </div>
            )}
            {user && (
              <label className="flex cursor-pointer items-center gap-2 text-stone-700">
                <input
                  type="checkbox"
                  checked={mine}
                  onChange={(e) =>
                    setFilter("mine", e.target.checked ? "1" : "")
                  }
                  className="h-4 w-4 accent-primary"
                />
                Only my posts
              </label>
            )}
            <span className="text-stone-500" aria-live="polite">
              {loading
                ? "Loading…"
                : `${contents.length} post${contents.length === 1 ? "" : "s"}`}
            </span>
            {filtersActive && (
              <button
                onClick={clearFilters}
                className="font-medium text-primary hover:underline"
              >
                Clear filters
              </button>
            )}
          </div>
        </div>

        {!loading && contents.length === 0 && (
          <div className="card p-10 text-center">
            <p className="font-medium text-stone-900">
              {filtersActive ? "No posts match your filters" : "No content yet"}
            </p>
            <p className="muted mt-1">
              {filtersActive
                ? "Try other words, another type or a wider date range."
                : "Articles and videos will appear here."}
            </p>
            {filtersActive && (
              <button onClick={clearFilters} className="btn-secondary mt-4">
                Clear filters
              </button>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {contents.map((c) => (
            <div
              key={c.id}
              className="card card-hover flex flex-col overflow-hidden"
            >
              {c.type === "article" ? (
                c.thumbnail ? (
                  <img
                    src={c.thumbnail}
                    alt={c.title}
                    className="h-44 w-full object-cover"
                  />
                ) : (
                  <div className="flex h-44 items-center justify-center bg-stone-100 text-sm text-stone-400">
                    Article
                  </div>
                )
              ) : (
                <iframe
                  className="aspect-video w-full"
                  src={embedUrl(c.url_or_text)}
                  allowFullScreen
                  title={c.title}
                />
              )}
              <div
                onClick={() => openPost(c)}
                className="flex flex-1 cursor-pointer flex-col p-4"
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && e.target === e.currentTarget)
                    openPost(c);
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="stat-label">
                    {c.type === "article" ? "Article" : "Video"}
                  </span>
                  {c.status !== "approved" && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        c.status === "pending"
                          ? "bg-amber-100 text-amber-800"
                          : "bg-red-100 text-red-700"
                      }`}
                    >
                      {c.status === "pending" ? "Pending review" : "Rejected"}
                    </span>
                  )}
                </div>
                <h3 className="mt-1 font-semibold text-stone-900">{c.title}</h3>
                <p className="mt-0.5 text-xs text-stone-500">
                  {c.author && <>by {c.author.username} · </>}
                  <time dateTime={c.created_at}>
                    {formatDate(c.created_at)}
                  </time>
                </p>
                {c.moderation_note && (
                  <p className="mt-2 rounded-lg bg-stone-50 px-2.5 py-1.5 text-xs text-stone-600">
                    {c.moderation_note}
                  </p>
                )}
                {(c.type === "article" || c.description) && (
                  <p className="mt-1 text-sm text-stone-600 line-clamp-3">
                    {c.type === "article" ? c.url_or_text : c.description}
                  </p>
                )}
                <div className="mt-auto flex items-center justify-between pt-4 text-sm">
                  <div className="flex items-center gap-4 text-stone-600">
                    {c.status === "approved" && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleLike(c);
                        }}
                        aria-pressed={c.liked}
                        aria-label={c.liked ? "Unlike" : "Like"}
                        className={`flex items-center gap-1 transition-transform active:scale-90 ${
                          c.liked ? "text-red-500" : "hover:text-stone-900"
                        }`}
                      >
                        <HeartIcon filled={c.liked} className="h-5 w-5" />
                        <span className="text-stone-600">{c.likes_count}</span>
                      </button>
                    )}
                    <span
                      className="flex items-center gap-1"
                      aria-label={countLabel(c.comments_count, "comment")}
                    >
                      <CommentIcon className="h-5 w-5" />
                      {c.comments_count}
                    </span>
                    {c.status === "approved" && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          sharePost(c);
                        }}
                        aria-label={`Share ${c.title}`}
                        className="hover:text-stone-900"
                      >
                        <ShareIcon className="h-5 w-5" />
                      </button>
                    )}
                  </div>
                  {canManage(c) && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        deleteContent(c.id);
                      }}
                      className="text-red-600 hover:underline"
                      aria-label={`Delete ${c.title}`}
                    >
                      Delete
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>

        {activeContent && (
          <div
            className="modal-backdrop"
            onClick={closePost}
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-title"
          >
            <div
              className="modal flex max-h-[92vh] max-w-6xl flex-col overflow-hidden p-0 md:h-[85vh] md:flex-row"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Post */}
              <div
                className="relative max-h-[40vh] shrink-0 overflow-y-auto bg-stone-50 md:max-h-none md:w-3/5 md:shrink"
                onDoubleClick={() => doubleTapLike(activeContent)}
              >
                {heartBurst && (
                  <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
                    <HeartIcon
                      filled
                      className="h-24 w-24 animate-ping text-white drop-shadow-lg"
                    />
                  </div>
                )}
                {activeContent.type === "youtube" ? (
                  <div
                    className={`flex flex-col ${activeContent.description ? "" : "h-full justify-center bg-stone-900"}`}
                  >
                    <div className="bg-stone-900">
                      <iframe
                        className="aspect-video w-full"
                        src={embedUrl(activeContent.url_or_text)}
                        allowFullScreen
                        title={activeContent.title}
                      />
                    </div>
                    {activeContent.description && (
                      <p className="whitespace-pre-line p-6 text-sm leading-relaxed text-stone-700">
                        {activeContent.description}
                      </p>
                    )}
                  </div>
                ) : (
                  <article>
                    {activeContent.thumbnail && (
                      <img
                        src={activeContent.thumbnail}
                        alt={activeContent.title}
                        className="max-h-80 w-full object-cover"
                      />
                    )}
                    <div className="p-6">
                      <p className="whitespace-pre-line text-sm leading-relaxed text-stone-700">
                        {activeContent.url_or_text}
                      </p>
                    </div>
                  </article>
                )}
              </div>

              {/* Comments */}
              <div className="flex min-h-0 flex-1 flex-col border-t border-stone-200 md:border-l md:border-t-0">
                <div className="flex items-start justify-between gap-4 border-b border-stone-200 px-5 py-4">
                  <div className="min-w-0">
                    <p className="stat-label">
                      {activeContent.type === "article" ? "Article" : "Video"}
                    </p>
                    <h3
                      id="modal-title"
                      className="mt-0.5 font-display text-lg font-semibold leading-snug text-stone-900"
                    >
                      {activeContent.title}
                    </h3>
                  </div>
                  <button
                    onClick={closePost}
                    className="btn-ghost -mr-2 shrink-0 px-2 py-1 text-xs"
                  >
                    Close
                  </button>
                </div>
                {activeContent.status === "approved" && (
                  <div className="border-b border-stone-200 px-5 py-3">
                    <div className="flex items-center gap-4 text-stone-800">
                      <button
                        onClick={() => toggleLike(activeContent)}
                        aria-pressed={activeContent.liked}
                        aria-label={activeContent.liked ? "Unlike" : "Like"}
                        className={`transition-transform active:scale-90 ${
                          activeContent.liked
                            ? "text-red-500"
                            : "hover:text-stone-500"
                        }`}
                      >
                        <HeartIcon filled={activeContent.liked} />
                      </button>
                      <button
                        onClick={() => sharePost(activeContent)}
                        aria-label="Share"
                        className="hover:text-stone-500"
                      >
                        <ShareIcon />
                      </button>
                    </div>
                    <p className="mt-1.5 text-sm font-semibold text-stone-900">
                      {activeContent.likes_count > 0
                        ? countLabel(activeContent.likes_count, "like")
                        : user
                          ? "Be the first to like this"
                          : "No likes yet"}
                    </p>
                    {!user && (
                      <p className="text-xs text-stone-500">
                        <Link
                          to="/login"
                          state={{
                            from: `/education?post=${activeContent.id}`,
                          }}
                          className="font-medium text-primary hover:underline"
                        >
                          Log in
                        </Link>{" "}
                        to like posts.
                      </p>
                    )}
                  </div>
                )}
                {activeContent.status === "approved" ? (
                  <Comments
                    key={activeContent.id}
                    contentId={activeContent.id}
                    onCountChange={handleCountChange}
                  />
                ) : (
                  <div className="flex flex-1 items-center justify-center p-8 text-center">
                    <div>
                      <p className="font-semibold text-stone-900">
                        {activeContent.status === "pending"
                          ? "Waiting for review"
                          : "Not published"}
                      </p>
                      <p className="muted mt-1">
                        {activeContent.status === "pending"
                          ? "Comments open once an admin approves this post."
                          : "This post was rejected and is only visible to you."}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {showForm && (
          <div
            className="modal-backdrop"
            role="dialog"
            aria-modal="true"
            aria-labelledby="upload-modal-title"
          >
            <div className="modal max-w-md">
              <h3
                id="upload-modal-title"
                className="text-lg font-semibold text-stone-900"
              >
                Share an article or video
              </h3>
              <div className="mt-5 space-y-4">
                <div>
                  <label htmlFor="title" className="label">
                    Title
                  </label>
                  <input
                    id="title"
                    type="text"
                    value={newContent.title}
                    onChange={(e) =>
                      setNewContent({ ...newContent, title: e.target.value })
                    }
                    className="input"
                  />
                </div>
                <div>
                  <label htmlFor="type" className="label">
                    Type
                  </label>
                  <select
                    id="type"
                    value={newContent.type}
                    onChange={(e) =>
                      setNewContent({
                        ...newContent,
                        type: e.target.value as "article" | "youtube",
                      })
                    }
                    className="input"
                  >
                    <option value="article">Article</option>
                    <option value="youtube">YouTube video</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="body" className="label">
                    {newContent.type === "article"
                      ? "Article content"
                      : "YouTube link"}
                  </label>
                  <textarea
                    id="body"
                    rows={newContent.type === "article" ? 6 : 2}
                    value={newContent.url_or_text}
                    onChange={(e) =>
                      setNewContent({
                        ...newContent,
                        url_or_text: e.target.value,
                      })
                    }
                    className="input"
                  />
                </div>
                {newContent.type === "youtube" && (
                  <div>
                    <label htmlFor="description" className="label">
                      Description{" "}
                      <span className="font-normal text-stone-400">
                        (optional)
                      </span>
                    </label>
                    <textarea
                      id="description"
                      rows={4}
                      maxLength={MAX_DESCRIPTION}
                      placeholder="What does the video show? Who is it for?"
                      value={newContent.description}
                      onChange={(e) =>
                        setNewContent({
                          ...newContent,
                          description: e.target.value,
                        })
                      }
                      className="input"
                      aria-describedby="description-count"
                    />
                    <p
                      id="description-count"
                      className="mt-1 text-right text-xs text-stone-400"
                    >
                      {newContent.description.length.toLocaleString()} /{" "}
                      {MAX_DESCRIPTION.toLocaleString()}
                    </p>
                  </div>
                )}
                {newContent.type === "article" && (
                  <div>
                    <label htmlFor="thumb" className="label">
                      Thumbnail
                    </label>
                    <input
                      id="thumb"
                      type="file"
                      accept="image/*"
                      onChange={(e) =>
                        setThumbnailFile(e.target.files?.[0] || null)
                      }
                      className="input"
                    />
                  </div>
                )}
              </div>
              <p className="mt-4 text-xs text-stone-500">
                Posts are checked automatically. Sexual, violent, hateful or
                offensive content is not allowed. Some posts are reviewed by an
                admin before they appear.
              </p>
              {formError && <p className="alert-error mt-3">{formError}</p>}
              <div className="mt-6 flex justify-end gap-2">
                <button onClick={closeForm} className="btn-secondary">
                  Cancel
                </button>
                <button
                  onClick={addContent}
                  disabled={publishing}
                  className="btn-primary"
                >
                  {publishing ? "Checking…" : "Publish"}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
      {toast && (
        <div
          role="status"
          className="fixed bottom-6 left-1/2 z-[60] max-w-[90vw] -translate-x-1/2 break-all rounded-full bg-stone-900 px-4 py-2 text-sm text-white shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
