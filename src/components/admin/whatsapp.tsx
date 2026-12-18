"use client";

import { useId, useRef, useState } from "react";
import { Drawer } from "@/components/admin/ui";
import { IconCheck, IconCopy, IconWhatsApp } from "@/components/icons";
import { waLink } from "@/lib/whatsapp";

/** A chat-bubble preview, an editable message and the two ways to send it. Nothing is sent automatically. */
export function WhatsAppDrawer({ open, onClose, heading, to, initialText, phone }: { open: boolean; onClose: () => void; heading: string; to: string; initialText: string; phone: string | null }) {
  if (!open) return null;
  return (
    <Drawer open onClose={onClose} title={heading} eyebrow="WhatsApp concierge">
      <Composer to={to} initialText={initialText} phone={phone} />
    </Drawer>
  );
}

function Composer({ to, initialText, phone }: { to: string; initialText: string; phone: string | null }) {
  const [text, setText] = useState(initialText);
  const [copied, setCopied] = useState(false);
  const id = useId();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      (document.getElementById(id) as HTMLTextAreaElement | null)?.select();
      document.execCommand("copy");
    }
    setCopied(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 2200);
  }

  return (
    <div>
      <p className="text-[0.875rem] text-stone">
        To <span className="font-medium text-obsidian">{to}</span>
      </p>
      <div className="mt-3 border border-obsidian/10 bg-ivory p-4" aria-label="Preview of the message">
        <div className="ml-auto w-fit max-w-[92%] border border-champagne/50 bg-alabaster px-4 py-3">
          <p className="whitespace-pre-line text-[0.9375rem] leading-relaxed text-obsidian">{text || "Your message appears here."}</p>
        </div>
      </div>
      <label htmlFor={id} className="field-label mb-1.5 mt-6 block">
        Edit the message before you send it
      </label>
      <textarea id={id} rows={7} value={text} onChange={(e) => setText(e.target.value)} className="field-boxed leading-relaxed" />
      <div className="mt-5 flex flex-wrap gap-3">
        <a href={waLink(text, phone)} target="_blank" rel="noopener noreferrer" className="btn btn-ink btn-sm">
          <IconWhatsApp size={18} /> Open in WhatsApp
        </a>
        <button type="button" onClick={copy} className="btn btn-line btn-sm">
          {copied ? <IconCheck size={16} /> : <IconCopy size={16} />} {copied ? "Copied" : "Copy message"}
        </button>
      </div>
      <p className="mt-4 text-[0.8125rem] leading-snug text-stone">
        {phone ? "This opens a chat with the number the client gave." : "This client has no usable number on file, so WhatsApp will ask you to choose the chat."}
      </p>
    </div>
  );
}
