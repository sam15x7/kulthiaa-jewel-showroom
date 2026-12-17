"use client";

import { useId, useRef, useState, type ReactNode } from "react";
import { IconCheck, IconClose, IconCopy, IconWhatsApp } from "@/components/icons";
import { Sheet } from "@/components/sheet";
import { waLink } from "@/lib/whatsapp";

interface ComposerProps {
  /** Who the message is for, for example "Ananya M., Kolkata". */
  to: string;
  initialText: string;
  /** wa.me digits for a real client, or null: WhatsApp then asks which chat to use. */
  phone: string | null;
  /** Called when the person opens WhatsApp, with the final text. */
  onOpened?: (text: string) => void;
  footer?: ReactNode;
}

/** A chat-bubble preview, an editable message, and the two ways to send it. */
export function WhatsAppComposer({ to, initialText, phone, onOpened, footer }: ComposerProps) {
  const [text, setText] = useState(initialText);
  const [copied, setCopied] = useState(false);
  const areaId = useId();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const area = document.getElementById(areaId) as HTMLTextAreaElement | null;
      area?.select();
      document.execCommand("copy");
    }
    setCopied(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 2200);
  }

  return (
    <div>
      <p className="text-[0.875rem] text-stone">
        To <span className="font-semibold text-ink">{to}</span>
      </p>

      <div className="mt-3 rounded-sm bg-bone p-4 sm:p-5" aria-label="Preview of the message">
        <div className="relative ml-auto w-fit max-w-[92%] rounded-lg rounded-tr-none bg-champagne-pale px-4 py-3 shadow-[0_1px_0_rgb(18_18_18/0.08)]">
          <p className="whitespace-pre-line text-[0.9375rem] leading-relaxed text-ink">{text || "Your message appears here."}</p>
          <p className="mt-1.5 text-right text-[0.75rem] text-stone">Preview</p>
        </div>
      </div>

      <div className="mt-5">
        <label htmlFor={areaId} className="field-label mb-1.5">
          Edit the message before you send it
        </label>
        <textarea
          id={areaId}
          rows={6}
          value={text}
          onChange={(e) => setText(e.target.value)}
          className="field-boxed resize-y leading-relaxed"
        />
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <a
          href={waLink(text, phone)}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => onOpened?.(text)}
          className="btn btn-ink btn-sm"
        >
          <IconWhatsApp size={18} />
          Open in WhatsApp
        </a>
        <button type="button" onClick={copy} className="btn btn-line btn-sm">
          {copied ? <IconCheck size={16} /> : <IconCopy size={16} />}
          {copied ? "Copied" : "Copy message"}
        </button>
        <span role="status" aria-live="polite" className="sr-only">
          {copied ? "Message copied" : ""}
        </span>
      </div>

      <p className="mt-4 text-[0.8125rem] leading-snug text-stone">
        {phone
          ? "This opens a chat with the number the client gave."
          : "This opens WhatsApp with the message ready. Pick the client's chat to send it. Sample clients have no real number, so nothing is sent from here."}
      </p>
      {footer}
    </div>
  );
}

interface SheetProps extends ComposerProps {
  open: boolean;
  onClose: () => void;
  heading: string;
  description?: string;
}

/** The composer in a centred modal. */
export function WhatsAppPreview({ open, onClose, heading, description, ...composer }: SheetProps) {
  return (
    <Sheet open={open} onClose={onClose} label={heading} side="center" panelClassName="max-w-xl">
      <div className="flex max-h-[calc(100dvh-2rem)] flex-col">
        <div className="flex items-start justify-between gap-4 border-b border-linen px-6 py-5">
          <div>
            <h2 className="font-serif text-[1.75rem] leading-tight text-obsidian">{heading}</h2>
            {description ? <p className="mt-1 text-[0.875rem] text-stone">{description}</p> : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="-mr-2 flex size-10 shrink-0 items-center justify-center text-ink hover:text-champagne-deep"
          >
            <IconClose size={22} />
          </button>
        </div>
        <div className="overflow-y-auto px-6 py-5">
          <WhatsAppComposer {...composer} />
        </div>
      </div>
    </Sheet>
  );
}
