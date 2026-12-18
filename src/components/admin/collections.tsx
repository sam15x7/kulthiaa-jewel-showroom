"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { useAdmin, useApi, useResource } from "@/components/admin/ctx";
import { ErrorNote, Loading, PanelHeader } from "@/components/admin/ui";
import { COLLECTIONS } from "@/lib/collections";
import type { ProductImage } from "@/lib/types";

interface Cover { slug: string; cover?: ProductImage; banner?: ProductImage }

export function Collections() {
  const { isDirector } = useAdmin();
  const covers = useResource<{ covers: Cover[] }>("/api/admin/collections");
  const [error, setError] = useState<string | null>(null);

  return (
    <section aria-labelledby="cv-h">
      <PanelHeader title="Collections" description="Choose the cover that appears on the home page arch and a banner for each collection page. Collections with no pieces yet can be dressed here, with no code." />
      {error ? <div className="mt-6"><ErrorNote>{error}</ErrorNote></div> : null}
      {covers.loading ? <div className="mt-8"><Loading /></div> : (
        <ul className="mt-8 grid gap-6 lg:grid-cols-2">
          {COLLECTIONS.map((c) => {
            const cur = covers.data?.covers.find((x) => x.slug === c.slug);
            return (
              <li key={c.slug} className="border border-obsidian/10 bg-alabaster p-5">
                <h3 className="font-serif text-[1.5rem] font-light text-obsidian">{c.name}</h3>
                <div className="mt-4 grid grid-cols-[7rem_1fr] gap-4">
                  <Slot slug={c.slug} kind="cover" image={cur?.cover} editable={isDirector} onDone={covers.reload} onError={setError} />
                  <Slot slug={c.slug} kind="banner" image={cur?.banner} editable={isDirector} onDone={covers.reload} onError={setError} />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function Slot({ slug, kind, image, editable, onDone, onError }: { slug: string; kind: "cover" | "banner"; image?: ProductImage; editable: boolean; onDone: () => Promise<void>; onError: (m: string | null) => void }) {
  const { csrf, toast } = useAdmin();
  const api = useApi();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  async function upload(file: File) {
    onError(null);
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return onError("Use a JPEG, PNG or WebP photograph.");
    if (file.size > 5 * 1024 * 1024) return onError("The photograph is over 5 MB.");
    setBusy(true);
    try {
      const fd = new FormData();
      fd.set("kind", `collection-${kind}`);
      fd.set("slug", slug);
      fd.set("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: fd, credentials: "same-origin", headers: { "x-csrf-token": csrf } });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "The upload failed.");
      toast(`${kind === "cover" ? "Cover" : "Banner"} updated.`);
      await onDone();
    } catch (e) {
      onError(e instanceof Error ? e.message : "The upload failed.");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    try {
      await api.del(`/api/admin/collections/${slug}?kind=${kind}`);
      toast("Removed. The default photography returns.");
      await onDone();
    } catch (e) {
      onError(e instanceof Error ? e.message : "Could not remove.");
    }
  }

  return (
    <div>
      <p className="label !text-[0.5625rem] text-stone">{kind === "cover" ? "Arch cover" : "Page banner"}</p>
      <div className={`relative mt-2 overflow-hidden border border-obsidian/10 bg-ivory ${kind === "cover" ? "aspect-[3/4]" : "aspect-[16/6]"}`}>
        {image ? <Image src={image.src} alt="" fill sizes="240px" quality={60} className="object-cover" /> : <span className="absolute inset-0 grid place-items-center text-[0.75rem] text-stone">Default</span>}
      </div>
      {editable ? (
        <div className="mt-2 flex gap-4">
          <button className="label link-edit !text-[0.5625rem] text-obsidian" disabled={busy} onClick={() => input.current?.click()}>{busy ? "Uploading" : image ? "Replace" : "Upload"}</button>
          {image ? <button className="label !text-[0.5625rem] text-[#8a2f2f]" onClick={() => void remove()}>Remove</button> : null}
          <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void upload(f); e.target.value = ""; }} />
        </div>
      ) : null}
    </div>
  );
}
