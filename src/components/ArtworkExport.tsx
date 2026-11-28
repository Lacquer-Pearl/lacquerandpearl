"use client";

import { useEffect, useState, type RefObject } from "react";
import { renderArtworkImage, saveArtworkImage } from "@/lib/exportImage";
import { useSave } from "@/lib/store";
import { Btn, Modal } from "@/components/ui";
import type { Artwork } from "@/lib/game";
import { t } from "@/lib/i18n";

export default function ArtworkExport({ art, svg, title, subtitle, onClose }: {
  art: Artwork; svg: RefObject<SVGSVGElement | null>; title: string; subtitle: string; onClose: () => void;
}) {
  const lang = useSave(s => s.lang);
  const sign = useSave(s => s.signArtwork);
  const ko = lang === "ko";
  const [name, setName] = useState(art.makerName ?? "");
  const [preview, setPreview] = useState<{ blob: Blob; url: string; name: string }>();
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    let url: string | undefined;
    const timer = window.setTimeout(async () => {
      if (!svg.current) return;
      try {
        const blob = await renderArtworkImage(svg.current, title, subtitle, name);
        if (!active) return;
        url = URL.createObjectURL(blob);
        setPreview({ blob, url, name });
        setError(false);
      } catch { if (active) setError(true); }
    }, 120);
    return () => { active = false; clearTimeout(timer); if (url) URL.revokeObjectURL(url); };
  }, [svg, title, subtitle, name, attempt]);

  async function save(share: boolean) {
    if (!preview || preview.name !== name || busy) return;
    sign(art.id, name);
    setBusy(true);
    try {
      const result = await saveArtworkImage(preview.blob, title, share);
      if (result !== "cancelled") setMessage(t(lang, result === "shared" ? "gallery.shared" : "gallery.saved"));
    } catch { setMessage(ko ? "저장하지 못했어요. 다시 시도해 주세요." : "Could not save. Please try again."); }
    finally { setBusy(false); }
  }

  const close = () => { sign(art.id, name); onClose(); };

  return <Modal onClose={close}><div className="export-sheet">
    <h2>{ko ? "저장할 이미지" : "Image preview"}</h2>
    {error ? <button onClick={() => setAttempt(n => n + 1)}>{ko ? "미리보기 다시 만들기" : "Retry preview"}</button>
      : preview && preview.name === name ? /* eslint-disable-next-line @next/next/no-img-element */
        <img src={preview.url} alt={title} width={900} height={1100} /> : <p>{ko ? "미리보기 준비 중…" : "Preparing preview…"}</p>}
    <label>{ko ? "작가 닉네임 (선택)" : "Artist nickname (optional)"}
      <input value={name} maxLength={24} onChange={e => { setName(e.target.value); setMessage(""); }}
        onBlur={e => sign(art.id, e.currentTarget.value)} /></label>
    <div className="flex flex-wrap justify-center gap-2">
      <Btn disabled={busy || error || !preview || preview.name !== name} onClick={() => void save(false)}><span className="camera-icon" aria-hidden="true" /> {t(lang, "result.save")}</Btn>
      <Btn variant="cream" disabled={busy || error || !preview || preview.name !== name} onClick={() => void save(true)}>{ko ? "공유" : "Share"}</Btn>
      <Btn variant="cream" onClick={close}>{t(lang, "common.close")}</Btn>
    </div>
    {message && <p role="status">{message}</p>}
  </div></Modal>;
}
