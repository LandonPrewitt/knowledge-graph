import { AnimatePresence, motion, type Transition } from "motion/react";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ClipboardEvent,
  type DragEvent,
  type KeyboardEvent,
} from "react";
import { getSourceUrl, isUnresolvedSource, type Attachment, type Source } from "./schema";
import { attachmentUrl, deleteAttachmentFile, uploadAttachment } from "./storage/api";
import { cn } from "./lib/cn";
import { Dialog } from "./components/ui/Dialog";
import { IconButton } from "./components/ui/IconButton";
import { Tooltip } from "./components/ui/Tooltip";
import { CheckIcon } from "./components/icons/check";
import { ChevronLeftIcon } from "./components/icons/chevron-left";
import { ChevronRightIcon } from "./components/icons/chevron-right";
import { CopyIcon } from "./components/icons/copy";
import { PlusIcon } from "./components/icons/plus";
import { XIcon } from "./components/icons/x";

const fluid: Transition = { duration: 0.22, ease: [0.22, 1, 0.36, 1] };

/* ------------------------------------------------------------------------- */
/* URL & favicon helpers                                                     */
/* ------------------------------------------------------------------------- */

export function normalizeLinkUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed || /\s/.test(trimmed)) return null;
  const hasScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(trimmed);
  const withScheme = hasScheme
    ? trimmed
    : trimmed.includes(".")
      ? `https://${trimmed}`
      : null;
  if (!withScheme) return null;
  try {
    const parsed = new URL(withScheme);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    if (!parsed.hostname) return null;
    if (!hasScheme && !parsed.hostname.includes(".")) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export function linkHostname(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./i, "");
  } catch {
    return url;
  }
}

export function faviconUrl(url: string): string | null {
  try {
    const host = new URL(url).hostname;
    if (!host) return null;
    return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=64`;
  } catch {
    return null;
  }
}

function compactPath(url: string): string | undefined {
  try {
    const parsed = new URL(url);
    const path = decodeURIComponent(parsed.pathname).replace(/\/+$/, "");
    const suffix = path + parsed.search;
    if (!suffix || suffix === "/") return undefined;
    return suffix.length > 48 ? suffix.slice(0, 47) + "…" : suffix;
  } catch {
    return undefined;
  }
}

export function describeLink(source: Source): {
  url: string;
  primary: string;
  secondary?: string;
} | null {
  const url = getSourceUrl(source);
  if (!url) return null;
  const host = linkHostname(url);
  const label =
    "label" in source && source.label
      ? source.label
      : "publisher" in source && source.publisher
        ? source.publisher
        : undefined;
  if (label && label.toLowerCase() !== host.toLowerCase()) {
    const kind = "kind" in source && source.kind ? source.kind : undefined;
    return {
      url,
      primary: label,
      secondary: kind ? `${host} · ${kind}` : host,
    };
  }
  return {
    url,
    primary: host,
    secondary: compactPath(url),
  };
}

/** Static (non-animated) icon for non-clickable favicon fallback. */
function StaticGlobeIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={cn("size-4 shrink-0 text-muted", className)}
    >
      <circle cx="12" cy="12" r="10" />
      <path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20" />
      <path d="M2 12h20" />
    </svg>
  );
}

/** Static external-link glyph inside clickable <a> rows. */
function StaticExternalIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={cn("size-3.5 shrink-0", className)}
    >
      <path d="M15 3h6v6" />
      <path d="M10 14 21 3" />
      <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
    </svg>
  );
}

/** Static image glyph for non-clickable upload dropzone visual cue. */
function StaticImageIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={cn("size-4 shrink-0 text-muted", className)}
    >
      <rect width="18" height="18" x="3" y="3" rx="2" ry="2" />
      <circle cx="9" cy="9" r="2" />
      <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
    </svg>
  );
}

export function SiteFavicon({ url, className }: { url: string; className?: string }) {
  const src = faviconUrl(url);
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);
  if (!src || failed) return <StaticGlobeIcon className={className} />;
  return (
    <img
      src={src}
      alt=""
      width={16}
      height={16}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={cn("size-4 shrink-0 rounded-[3px] object-contain", className)}
    />
  );
}

function CopyUrlButton({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    },
    [],
  );

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      if (timer.current !== null) window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard may be unavailable in restricted contexts
    }
  };

  return (
    <IconButton
      icon={copied ? CheckIcon : CopyIcon}
      label={copied ? "Copied link" : "Copy link"}
      variant="ghost"
      size="sm"
      iconSize={14}
      className={cn(copied && "text-accent")}
      onClick={handleCopy}
    />
  );
}

/* ------------------------------------------------------------------------- */
/* Links: read-only list & editor                                            */
/* ------------------------------------------------------------------------- */

export function LinksList({
  links,
  compact = false,
}: {
  links: Source[];
  compact?: boolean;
}) {
  if (links.length === 0) return null;
  return (
    <div className={cn("flex flex-col", compact ? "mt-2.5 gap-1.5" : "gap-2")}>
      {links.map((src, idx) => {
        const info = describeLink(src);
        if (info) {
          return (
            <div
              key={`${info.url}-${idx}`}
              className={cn(
                "flex items-center gap-1 rounded-card bg-accent/7 pr-1.5 transition hover:bg-accent/12",
                compact && "rounded-lg",
              )}
            >
              <a
                rel="noopener noreferrer"
                target="_blank"
                href={info.url}
                aria-label={`${info.primary} (opens in a new tab)`}
                className={cn(
                  "group/link flex min-w-0 flex-1 items-center gap-2.5 rounded-card text-accent no-underline transition",
                  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
                  compact ? "px-2.5 py-2 text-sm" : "px-3 py-2.5 text-[14.5px]",
                )}
              >
                <SiteFavicon url={info.url} className={compact ? "size-3.5" : "size-4"} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold leading-snug">{info.primary}</span>
                  {info.secondary && (
                    <small className="block truncate font-sans text-xs font-normal text-muted">
                      {info.secondary}
                    </small>
                  )}
                </span>
                <StaticExternalIcon className="text-accent/75 transition-transform group-hover/link:translate-x-0.5 group-hover/link:-translate-y-0.5" />
              </a>
              <CopyUrlButton url={info.url} />
            </div>
          );
        }
        if (isUnresolvedSource(src)) {
          return (
            <p key={`unresolved-${idx}`} className="m-0 font-sans text-xs text-muted">
              Unresolved source: {src.note}
            </p>
          );
        }
        return null;
      })}
    </div>
  );
}

export function useLinksDraft(initial: Source[]) {
  const [links, setLinks] = useState<Source[]>(initial);
  const [draftUrl, setDraftUrl] = useState("");
  const [linkError, setLinkError] = useState<string | null>(null);

  const addUrl = useCallback((raw: string): boolean => {
    const normalized = normalizeLinkUrl(raw);
    if (!normalized) {
      setLinkError("Enter a valid http(s) URL.");
      return false;
    }
    setLinkError(null);
    setLinks((prev) =>
      prev.some((s) => getSourceUrl(s) === normalized)
        ? prev
        : [...prev, { url: normalized }],
    );
    setDraftUrl("");
    return true;
  }, []);

  const commitLinks = useCallback((): { ok: true; links: Source[] } | { ok: false; error: string } => {
    const trimmed = draftUrl.trim();
    if (!trimmed) return { ok: true, links };
    const normalized = normalizeLinkUrl(trimmed);
    if (!normalized) {
      const error = "Enter a valid http(s) URL.";
      setLinkError(error);
      return { ok: false, error };
    }
    setLinkError(null);
    const next = links.some((s) => getSourceUrl(s) === normalized)
      ? links
      : [...links, { url: normalized }];
    setLinks(next);
    setDraftUrl("");
    return { ok: true, links: next };
  }, [draftUrl, links]);

  return {
    links,
    setLinks,
    draftUrl,
    setDraftUrl: (value: string) => {
      setDraftUrl(value);
      if (linkError) setLinkError(null);
    },
    linkError,
    addUrl,
    commitLinks,
  };
}

export function LinksEditor({
  links,
  draftUrl,
  linkError,
  onChangeLinks,
  onChangeDraftUrl,
  onAddUrl,
  disabled,
  inputClassName,
}: {
  links: Source[];
  draftUrl: string;
  linkError: string | null;
  onChangeLinks: (next: Source[]) => void;
  onChangeDraftUrl: (value: string) => void;
  onAddUrl: (raw: string) => boolean;
  disabled?: boolean;
  inputClassName?: string;
}) {
  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      if (draftUrl.trim()) onAddUrl(draftUrl);
    }
  };

  const handlePaste = (e: ClipboardEvent<HTMLInputElement>) => {
    const text = e.clipboardData.getData("text/plain").trim();
    if (!draftUrl.trim() && text && normalizeLinkUrl(text)) {
      e.preventDefault();
      onAddUrl(text);
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-1.5">
        <input
          type="text"
          inputMode="url"
          className={cn(
            "m-0 block h-[38px] w-full min-w-0 cursor-text rounded-lg border border-line bg-canvas px-2.5 py-2",
            "font-sans text-sm leading-[1.45] text-ink transition placeholder:text-muted",
            "focus-visible:border-accent/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
            linkError && "border-danger-soft",
            inputClassName,
          )}
          disabled={disabled}
          value={draftUrl}
          onChange={(e) => onChangeDraftUrl(e.target.value)}
          onKeyDown={handleKeyDown}
          onPaste={handlePaste}
          placeholder="Paste a link…"
          aria-label="Paste a link"
          aria-invalid={linkError ? "true" : undefined}
        />
        <IconButton
          icon={PlusIcon}
          label="Add link"
          size="md"
          variant="outline"
          className="h-[38px] w-[38px] rounded-lg"
          disabled={disabled || !draftUrl.trim()}
          onClick={() => onAddUrl(draftUrl)}
        />
      </div>

      {linkError && (
        <p className="m-0 font-sans text-xs text-danger-soft" role="alert">
          {linkError}
        </p>
      )}

      <AnimatePresence initial={false}>
        {links.length > 0 && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={fluid}
            className="flex flex-col gap-1.5 overflow-hidden"
          >
            <AnimatePresence initial={false}>
              {links.map((src, idx) => {
                const info = describeLink(src);
                const key = info ? `${info.url}-${idx}` : `unresolved-${idx}`;
                return (
                  <motion.div
                    key={key}
                    layout
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.96 }}
                    transition={fluid}
                    className="flex items-center gap-2 rounded-lg border border-line bg-canvas px-2.5 py-1.5"
                  >
                    {info ? (
                      <>
                        <SiteFavicon url={info.url} />
                        <a
                          href={info.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-w-0 flex-1 text-ink no-underline hover:text-accent"
                        >
                          <span className="block truncate text-xs font-semibold leading-tight">
                            {info.primary}
                          </span>
                          {info.secondary && (
                            <span className="block truncate text-[11px] text-muted">
                              {info.secondary}
                            </span>
                          )}
                        </a>
                      </>
                    ) : isUnresolvedSource(src) ? (
                      <span className="min-w-0 flex-1 truncate text-xs text-muted">
                        Unresolved: {src.note}
                      </span>
                    ) : null}
                    <IconButton
                      icon={XIcon}
                      label="Remove link"
                      variant="ghost"
                      size="sm"
                      iconSize={13}
                      disabled={disabled}
                      onClick={() => onChangeLinks(links.filter((_, i) => i !== idx))}
                    />
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ------------------------------------------------------------------------- */
/* Attachments: upload hook, editor, gallery, lightbox                       */
/* ------------------------------------------------------------------------- */

export function extractImageFiles(data: DataTransfer | null | undefined): File[] {
  if (!data) return [];
  const files: File[] = [];
  if (data.items) {
    for (const item of Array.from(data.items)) {
      if (item.kind === "file" && item.type.startsWith("image/")) {
        const file = item.getAsFile();
        if (file) files.push(file);
      }
    }
  }
  if (files.length === 0 && data.files) {
    for (const file of Array.from(data.files)) {
      if (file.type.startsWith("image/")) files.push(file);
    }
  }
  return files;
}

export function useAttachmentsDraft(
  slug: string,
  initial: Attachment[],
  canUpload: boolean,
) {
  const [attachments, setAttachments] = useState<Attachment[]>(initial);
  const [uploadingCount, setUploadingCount] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const uploadedInSession = useRef<Set<string>>(new Set());

  const uploadFiles = useCallback(
    async (files: File[]) => {
      const images = files.filter((f) => f.type.startsWith("image/"));
      if (images.length === 0) return;
      if (!canUpload) {
        setUploadError("Attachments require local disk mode (npm run dev).");
        return;
      }
      setUploadError(null);
      setUploadingCount((n) => n + images.length);
      const results = await Promise.allSettled(
        images.map((file) => uploadAttachment(slug, file, file.name || undefined)),
      );
      const added: Attachment[] = [];
      let firstError: string | null = null;
      for (const r of results) {
        if (r.status === "fulfilled") {
          uploadedInSession.current.add(r.value.filename);
          added.push(r.value);
        } else if (!firstError) {
          firstError = r.reason instanceof Error ? r.reason.message : String(r.reason);
        }
      }
      if (added.length > 0) {
        setAttachments((prev) => [...prev, ...added]);
      }
      if (firstError) setUploadError(firstError);
      setUploadingCount((n) => Math.max(0, n - images.length));
    },
    [slug, canUpload],
  );

  const removeAttachment = useCallback(
    (att: Attachment) => {
      setAttachments((prev) => prev.filter((item) => item.id !== att.id));
      if (uploadedInSession.current.has(att.filename)) {
        uploadedInSession.current.delete(att.filename);
        void deleteAttachmentFile(slug, att.filename);
      }
    },
    [slug],
  );

  const handlePaste = useCallback(
    (e: ClipboardEvent<HTMLElement>) => {
      const images = extractImageFiles(e.clipboardData);
      if (images.length === 0) return;
      e.preventDefault();
      void uploadFiles(images);
    },
    [uploadFiles],
  );

  const cleanupUnsaved = useCallback(() => {
    for (const filename of uploadedInSession.current) {
      void deleteAttachmentFile(slug, filename);
    }
    uploadedInSession.current.clear();
  }, [slug]);

  const markSaved = useCallback(() => {
    uploadedInSession.current.clear();
  }, []);

  return {
    attachments,
    uploadingCount,
    uploadError,
    uploadFiles,
    removeAttachment,
    handlePaste,
    cleanupUnsaved,
    markSaved,
  };
}

export function AttachmentsEditor({
  slug,
  attachments,
  uploadingCount,
  uploadError,
  onUploadFiles,
  onRemove,
  disabled,
  canUpload,
}: {
  slug: string;
  attachments: Attachment[];
  uploadingCount: number;
  uploadError: string | null;
  onUploadFiles: (files: File[]) => void;
  onRemove: (att: Attachment) => void;
  disabled?: boolean;
  canUpload: boolean;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    if (disabled || !canUpload) return;
    e.preventDefault();
    if (!dragging) setDragging(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
      setDragging(false);
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    if (disabled || !canUpload) return;
    const files = extractImageFiles(e.dataTransfer);
    if (files.length > 0) onUploadFiles(files);
  };

  return (
    <div className="flex flex-col gap-2">
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={cn(
          "flex items-center justify-between gap-2 rounded-lg border border-dashed px-3 py-2 transition",
          dragging
            ? "border-accent bg-accent/10"
            : "border-line bg-canvas/70 hover:border-accent/45",
          (disabled || !canUpload) && "opacity-55",
        )}
      >
        <div className="flex min-w-0 items-center gap-2 text-xs text-muted">
          <StaticImageIcon />
          <span className="truncate">
            {canUpload ? "Paste or drop images" : "Local disk mode required"}
          </span>
        </div>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          disabled={disabled || !canUpload}
          onChange={(e) => {
            const list = e.currentTarget.files ? Array.from(e.currentTarget.files) : [];
            e.currentTarget.value = "";
            if (list.length > 0) onUploadFiles(list);
          }}
        />
        <IconButton
          icon={PlusIcon}
          label="Add image"
          size="sm"
          variant="outline"
          disabled={disabled || !canUpload}
          onClick={() => fileInputRef.current?.click()}
        />
      </div>

      {uploadError && (
        <p className="m-0 font-sans text-xs text-danger-soft" role="alert">
          {uploadError}
        </p>
      )}

      <AnimatePresence initial={false}>
        {(attachments.length > 0 || uploadingCount > 0) && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={fluid}
            className="grid grid-cols-3 gap-2 overflow-hidden pt-0.5"
          >
            <AnimatePresence initial={false}>
              {attachments.map((att) => (
                <motion.div
                  key={att.id}
                  layout
                  initial={{ opacity: 0, scale: 0.92 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.88 }}
                  transition={fluid}
                  className="group/att relative grid aspect-square place-items-center overflow-hidden rounded-lg border border-line bg-canvas p-1"
                >
                  <img
                    src={attachmentUrl(slug, att.filename)}
                    alt={att.name ?? "Attachment"}
                    loading="lazy"
                    className="size-full object-contain object-center"
                  />
                  <IconButton
                    icon={XIcon}
                    label="Remove attachment"
                    variant="ghost"
                    size="sm"
                    iconSize={13}
                    disabled={disabled}
                    className="absolute top-1 right-1 size-6 rounded-full bg-surface/85 text-ink shadow-sm backdrop-blur-xs enabled:hover:bg-danger-soft enabled:hover:text-white"
                    onClick={() => onRemove(att)}
                  />
                </motion.div>
              ))}
              {Array.from({ length: uploadingCount }).map((_, idx) => (
                <motion.div
                  key={`uploading-${idx}`}
                  initial={{ opacity: 0, scale: 0.92 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  transition={fluid}
                  className="grid aspect-square place-items-center rounded-lg border border-line bg-canvas"
                  aria-label="Uploading image"
                >
                  <span className="size-5 animate-spin rounded-full border-2 border-accent/30 border-t-accent" />
                </motion.div>
              ))}
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function AttachmentsGallery({
  slug,
  attachments,
  onOpen,
  compact = false,
}: {
  slug: string;
  attachments: Attachment[];
  onOpen: (index: number) => void;
  compact?: boolean;
}) {
  if (attachments.length === 0) return null;
  return (
    <div
      className={cn(
        "grid gap-2",
        compact
          ? "mt-2.5 grid-cols-3"
          : attachments.length === 1
            ? "grid-cols-1"
            : "grid-cols-2",
      )}
    >
      {attachments.map((att, idx) => (
        <Tooltip key={att.id} content={att.name ?? "View image"}>
          <button
            type="button"
            onClick={() => onOpen(idx)}
            aria-label={att.name ? `View ${att.name}` : `View attachment ${idx + 1}`}
            className={cn(
              "group/thumb relative grid w-full cursor-pointer place-items-center overflow-hidden rounded-lg border border-line bg-canvas transition",
              "hover:border-accent/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
              compact
                ? "aspect-square p-1"
                : attachments.length === 1
                  ? "max-h-60 p-2"
                  : "aspect-4/3 p-1.5",
            )}
          >
            <img
              src={attachmentUrl(slug, att.filename)}
              alt={att.name ?? "Attachment"}
              loading="lazy"
              className={cn(
                "object-contain object-center transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/thumb:scale-[1.03]",
                !compact && attachments.length === 1 ? "max-h-56 max-w-full" : "size-full",
              )}
            />
          </button>
        </Tooltip>
      ))}
    </div>
  );
}

export function AttachmentLightbox({
  slug,
  attachments,
  index,
  onChangeIndex,
  onClose,
}: {
  slug: string;
  attachments: Attachment[];
  index: number;
  onChangeIndex: (next: number) => void;
  onClose: () => void;
}) {
  const open = attachments.length > 0 && index >= 0 && index < attachments.length;
  const current = open ? attachments[index] : undefined;
  const hasMultiple = attachments.length > 1;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={
        current?.name ??
        (hasMultiple ? `Attachment ${index + 1} of ${attachments.length}` : "Attachment")
      }
      className="max-w-4xl"
    >
      {current && (
        <div className="flex flex-col items-center gap-3">
          <div className="relative flex w-full items-center justify-center overflow-hidden rounded-lg bg-canvas p-2">
            <img
              src={attachmentUrl(slug, current.filename)}
              alt={current.name ?? "Attachment"}
              className="max-h-[72vh] w-auto max-w-full rounded object-contain"
            />
          </div>
          {hasMultiple && (
            <div className="flex items-center gap-3">
              <IconButton
                icon={ChevronLeftIcon}
                label="Previous attachment"
                variant="outline"
                size="sm"
                onClick={() =>
                  onChangeIndex((index - 1 + attachments.length) % attachments.length)
                }
              />
              <span className="font-mono text-xs text-muted">
                {index + 1} / {attachments.length}
              </span>
              <IconButton
                icon={ChevronRightIcon}
                label="Next attachment"
                variant="outline"
                size="sm"
                onClick={() => onChangeIndex((index + 1) % attachments.length)}
              />
            </div>
          )}
        </div>
      )}
    </Dialog>
  );
}
