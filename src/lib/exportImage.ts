"use client";

import { inlineNacreImages } from "./nacre";

/** 미리보기와 저장에 같은 PNG를 사용한다. */
export async function renderArtworkImage(svg: SVGSVGElement, title: string, subtitle: string, nickname: string) {
  const clone = svg.cloneNode(true) as SVGSVGElement;
  clone.setAttributeNS("http://www.w3.org/2000/xmlns/", "xmlns", "http://www.w3.org/2000/svg");
  clone.setAttribute("width", "720");
  clone.setAttribute("height", "720");
  clone.querySelectorAll("animateTransform").forEach((n) => n.remove());
  inlineNacreImages(clone);
  const images = Array.from(clone.querySelectorAll("image"));
  const paths = new Set(images.map(el => el.getAttribute("href")).filter((s): s is string => !!s && s.startsWith("/")));
  await Promise.all(Array.from(paths, async path => {
    const response = await fetch(path);
    if (!response.ok) throw new Error("Could not load artwork image");
    const blob = await response.blob();
    const data = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
    for (const el of images) if (el.getAttribute("href") === path) el.setAttribute("href", data);
  }));
  const xml = new XMLSerializer().serializeToString(clone);
  const url = URL.createObjectURL(new Blob([xml], { type: "image/svg+xml;charset=utf-8" }));
  const img = await loadImage(url).finally(() => URL.revokeObjectURL(url));

  const W = 900;
  const H = 1100;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, "#3b2619");
  bg.addColorStop(1, "#1d120b");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(W / 2, 470, 60, W / 2, 470, 520);
  glow.addColorStop(0, "rgba(232, 196, 140, 0.22)");
  glow.addColorStop(1, "rgba(232, 196, 140, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = "#b8945a";
  ctx.lineWidth = 4;
  roundRect(ctx, 30, 30, W - 60, H - 60, 48);
  ctx.stroke();
  ctx.strokeStyle = "rgba(184, 148, 90, 0.4)";
  ctx.lineWidth = 1.5;
  roundRect(ctx, 44, 44, W - 88, H - 88, 38);
  ctx.stroke();
  ctx.drawImage(img, 90, 110, 720, 720);

  const font = getComputedStyle(document.body).fontFamily;
  ctx.fillStyle = "#f1e2c4";
  ctx.textAlign = "center";
  ctx.font = `56px ${font}`;
  ctx.fillText(title, W / 2, 920, W - 120);
  ctx.font = `34px ${font}`;
  ctx.fillStyle = "#cdb48a";
  ctx.fillText(subtitle, W / 2, 975);
  ctx.font = `30px ${font}`;
  ctx.fillText(nickname.trim() || "Lacquer & Pearl · 나전칠기 장인", W / 2, 1035, W - 120);

  return new Promise<Blob>((resolve, reject) => canvas.toBlob((b) =>
    b ? resolve(b) : reject(new Error("Could not export artwork image")), "image/png"));
}

export async function saveArtworkImage(blob: Blob, title: string, offerShare = true) {
  const file = new File([blob], `lacquer-pearl-${Date.now()}.png`, { type: "image/png" });
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (offerShare && nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file], title: "Lacquer & Pearl", text: `${title} — 내가 만든 나전칠기 ✨` });
      return "shared";
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return "cancelled";
      /* 공유를 지원하지 않거나 실패하면 다운로드로 대체합니다. */
    }
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  return "downloaded";
}

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((res, rej) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = rej;
    img.src = src;
  });
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
