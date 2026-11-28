"use client";

import { useEffect, useRef } from "react";
import type { Locale } from "@/lib/i18n";

export default function WorkshopIntro({ lang, replay = false, onFinish }: { lang: Locale; replay?: boolean; onFinish: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    let mounted = true;
    const finish = () => { if (mounted) onFinish(); };
    if (!replay && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      finish();
      return;
    }
    void video.current?.play().catch(finish);
    const timeout = window.setTimeout(finish, 9000);
    return () => { mounted = false; window.clearTimeout(timeout); };
  }, [onFinish, replay]);
  return <section className="workshop-intro" aria-label={lang === "ko" ? "나전공방" : "Lacquer & Pearl"}>
    <video ref={video} muted playsInline preload="metadata" poster="/images/demo/peony-case.webp"
      src="/video/workshop-intro.mp4" onEnded={onFinish} onError={onFinish} />
    <button type="button" onClick={onFinish}>{lang === "ko" ? "건너뛰기" : "Skip intro"} ›</button>
  </section>;
}
