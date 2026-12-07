"use client";

import { useEffect, useMemo, useState } from "react";
import { Copy, ExternalLink, Share2, X } from "lucide-react";
import { createSocialShareLinks } from "@/lib/share-links";

type ShareDialogProps = {
  shareUrl: string;
  projectName: string;
  isLocalOrigin: boolean;
  onClose: () => void;
};

export function ShareDialog({ shareUrl, projectName, isLocalOrigin, onClose }: ShareDialogProps) {
  const [canUseNativeShare, setCanUseNativeShare] = useState(false);
  const [feedback, setFeedback] = useState("");
  const message = `${projectName} — Made with iloveemoji Studio`;
  const socialLinks = useMemo(
    () => createSocialShareLinks(shareUrl, projectName),
    [projectName, shareUrl],
  );

  useEffect(() => {
    setCanUseNativeShare(typeof navigator.share === "function");
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setFeedback("Link copied. Paste it into any social app.");
    } catch {
      setFeedback("Could not access the clipboard. Select the link above and copy it manually.");
    }
  }

  async function shareWithDevice() {
    try {
      await navigator.share({ title: projectName, text: message, url: shareUrl });
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return;
      setFeedback("Your device could not open the share sheet. Copy the link instead.");
    }
  }

  return (
    <div
      className="fixed inset-0 z-[80] grid place-items-center bg-slate-950/75 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="share-dialog-title"
        className="w-full max-w-lg rounded-2xl border border-slate-700 bg-slate-900 p-5 shadow-2xl sm:p-6"
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <h2 id="share-dialog-title" className="text-lg font-semibold text-slate-50">Share your creation</h2>
            <p className="mt-1 text-sm text-slate-400">Anyone with the link can open a copy of this design.</p>
          </div>
          <button type="button" className="studio-icon-btn" onClick={onClose} aria-label="Close share dialog">
            <X size={16} />
          </button>
        </div>

        <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-400" htmlFor="share-link">
          Direct link
        </label>
        <div className="flex gap-2">
          <input
            id="share-link"
            className="min-w-0 flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-200"
            value={shareUrl}
            readOnly
            onFocus={(event) => event.currentTarget.select()}
            aria-describedby="share-link-help"
          />
          <button type="button" className="btn-aurora !min-h-[40px] !px-3" onClick={() => void copyLink()}>
            <Copy size={14} /> <span className="hidden sm:inline">Copy</span>
          </button>
        </div>

        <p id="share-link-help" className="mt-2 text-xs leading-relaxed text-slate-400">
          {isLocalOrigin
            ? "This is a local preview link. Deploy iloveemoji to a public HTTPS address before sharing it with others."
            : "The link contains this design's settings and layers. Avoid including private text in a shared design."}
        </p>

        {canUseNativeShare && (
          <button
            type="button"
            className="btn-glass mt-4 flex w-full items-center justify-center gap-2"
            onClick={() => void shareWithDevice()}
            disabled={isLocalOrigin}
          >
            <Share2 size={15} /> Share with an app on this device
          </button>
        )}

        <div className="my-4 flex items-center gap-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          <span className="h-px flex-1 bg-slate-800" />
          Share directly
          <span className="h-px flex-1 bg-slate-800" />
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {socialLinks.map((link) => (
            <a
              key={link.id}
              className={`flex min-h-10 items-center justify-between gap-2 rounded-xl border border-slate-700 px-3 text-sm font-medium text-slate-200 transition-colors ${isLocalOrigin ? "pointer-events-none opacity-45" : "hover:border-violet-400/60 hover:bg-violet-500/10"}`}
              href={isLocalOrigin ? undefined : link.href}
              target={isLocalOrigin ? undefined : "_blank"}
              rel={isLocalOrigin ? undefined : "noopener noreferrer"}
              aria-disabled={isLocalOrigin}
              tabIndex={isLocalOrigin ? -1 : 0}
              title={isLocalOrigin ? "Deploy the app to a public URL before sharing" : `Share on ${link.label}`}
            >
              {link.label}
              <ExternalLink size={13} className="text-slate-500" aria-hidden="true" />
            </a>
          ))}
        </div>
        <p className="mt-3 text-xs leading-relaxed text-slate-500">
          Instagram, TikTok, and other apps without web share links are available through your device&apos;s share sheet or by copying the link. Platform link and posting rules vary.
        </p>
        {feedback && <p className="mt-3 text-sm text-cyan-300" role="status">{feedback}</p>}
      </section>
    </div>
  );
}
