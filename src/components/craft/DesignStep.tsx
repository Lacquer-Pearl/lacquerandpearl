"use client";

import { useContext, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import Artwork from "@/components/Artwork";
import UiIcon, { MATERIAL_ICONS } from "@/components/UiIcon";
import { Btn, Coin, Modal } from "@/components/ui";
import MotifIcon, { NacreSwatch } from "@/components/MotifIcon";
import {
  LACQUERS,
  LACQUER_LIST,
  MATERIALS,
  MOTIFS,
  PATTERN_MOTIFS,
  PEARL_LIST,
  SHAPES,
  SHAPE_LIST,
  type PearlId,
  SHAPE_MOTIFS,
  motifLocalBox,
  type MaterialId,
  type MotifId,
} from "@/lib/data";
import {
  countMotifs,
  newPiece,
  nextPatternSlot,
  pearlShare,
  piecePearl,
  snapToPattern,
  uid,
  type Commission,
  type Design,
  type PlacedPiece,
} from "@/lib/game";
import {
  lacquerName,
  materialName,
  motifMeaning,
  motifName,
  pearlName,
  shapeName,
  t,
  type Locale,
} from "@/lib/i18n";
import { sfx } from "@/lib/sound";
import {
  LARGE_SHELL_SPECS,
  largeKey,
  maxScaleOnSheet,
  sheetUse,
  type ShellLedger,
  type ShellPlan,
  type ShellStock,
} from "@/lib/shellNest";
import { costFor, useSave } from "@/lib/store";
import { GIFT_ID, VISITOR_ID } from "@/lib/workshopStory";
import LessonGate, { GiftLessons, type Lesson } from "./LessonGate";
import ToolDrawer, { useDesktopBench } from "./ToolDrawer";
import BenchLayout from "./BenchLayout";
import { StepHeader } from "./common";
import NestStep, { motifPolygons, needsLargeSheet, type NestActions, type NestStatus } from "./NestStep";

const MAX_PIECES = 32;
const MIN_S = 0.5;
const MAX_S = 2.5;

type Stage = "art" | "shell" | "review";
const STAGES: Stage[] = ["art", "shell", "review"];

type PatternPiece = Pick<PlacedPiece, "motif" | "x" | "y" | "s" | "r"> & { pearl: PearlId };
const BOX_PATTERNS: { ko: string; en: string; pieces: PatternPiece[] }[] = [
  { ko: "모란나비문", en: "Peonies & butterfly", pieces: [
    { motif: "peony", x: 94, y: 185, s: 1.14, r: -14, pearl: "white" },
    { motif: "peony", x: 160, y: 143, s: 1, r: 20, pearl: "abalone" },
    { motif: "butterfly", x: 214, y: 99, s: 0.85, r: -24, pearl: "white" },
  ] },
  { ko: "송학문", en: "Pine & crane", pieces: [
    { motif: "pine", x: 99, y: 164, s: 1.25, r: -8, pearl: "abalone" },
    { motif: "crane", x: 182, y: 125, s: 1.3, r: -12, pearl: "white" },
    { motif: "moon", x: 216, y: 88, s: 0.55, r: 0, pearl: "white" },
  ] },
];

const capCache = new Map<string, number>();
/** 대형 자개패 한 장에 들어가는 가장 큰 배율 */
function maxScaleFor(motif: MotifId, pearl: PearlId) {
  const key = `${motif}:${pearl}`;
  let cap = capCache.get(key);
  if (cap === undefined) {
    cap = Math.min(MAX_S, Math.floor(maxScaleOnSheet(motifPolygons(motif), LARGE_SHELL_SPECS[pearl]) * 100) / 100);
    capCache.set(key, cap);
  }
  return cap;
}

function capPiece(piece: PlacedPiece, pearl: PearlId): PlacedPiece {
  const cap = maxScaleFor(piece.motif, pearl);
  return piece.s > cap ? { ...piece, s: cap } : piece;
}

type DragState =
  | { kind: "move"; sx: number; sy: number; origins: { id: string; x: number; y: number }[] }
  | { kind: "scale"; id: string; startDist: number; startS: number }
  | { kind: "rotate"; id: string; startAngle: number; startR: number }
  | { kind: "marquee"; x0: number; y0: number; x1: number; y1: number; add: boolean; base: string[] };

function marqueeRect(d: { x0: number; y0: number; x1: number; y1: number }) {
  return {
    x: Math.min(d.x0, d.x1),
    y: Math.min(d.y0, d.y1),
    w: Math.abs(d.x1 - d.x0),
    h: Math.abs(d.y1 - d.y0),
  };
}

function localToWorld(p: Pick<PlacedPiece, "x" | "y" | "r" | "s"> & { flipX?: boolean }, lx: number, ly: number) {
  const rad = (p.r * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const x = lx * (p.flipX ? -p.s : p.s);
  const y = ly * p.s;
  return { x: p.x + x * cos - y * sin, y: p.y + x * sin + y * cos };
}

function angleAt(cx: number, cy: number, x: number, y: number) {
  return (Math.atan2(y - cy, x - cx) * 180) / Math.PI;
}

function keepPlan(plan: ShellPlan, design: Design, ledger: ShellLedger): ShellPlan {
  const pearlOf = new Map<string, PearlId>();
  for (const sheet of ledger.sheets) pearlOf.set(sheet.id, sheet.pearl);
  for (const sheet of plan.sheets) pearlOf.set(sheet.id, sheet.pearl);
  const live = new Map(design.pieces.map((piece) => [piece.id, piece]));
  const placements = plan.placements.filter((item) => {
    const piece = live.get(item.pieceId);
    return !!piece && piece.motif === item.motifId && piece.s === item.s && pearlOf.get(item.sheetId) === piecePearl(piece, design);
  });
  if (placements.length === plan.placements.length) return plan;
  const used = new Set(placements.map((item) => item.sheetId));
  return { ...plan, placements, sheets: plan.sheets.filter((sheet) => used.has(sheet.id)) };
}

export default function DesignStep({
  design,
  setDesign,
  commission,
  ledger,
  stock,
  initialPlan,
  onStart,
}: {
  design: Design;
  setDesign: (d: Design) => void;
  commission?: Commission;
  ledger: ShellLedger;
  stock: ShellStock;
  initialPlan?: ShellPlan;
  onStart: (plan: ShellPlan) => { ok: true } | { ok: false; missing: PearlId; large?: boolean };
}) {
  const [selected, setSelectedIds] = useState<string[]>([]);
  const firstGift = useContext(GiftLessons);
  const visitor = commission?.id === VISITOR_ID;
  const [patternName, setPatternName] = useState<string | null>(null);
  const wide = useDesktopBench();
  const [motifsOpen, setMotifsOpen] = useState(false);
  const [placingButterfly, setPlacingButterfly] = useState(false);
  const hasButterfly = design.pieces.some(p => p.motif === "butterfly");
  const [showLacquer, setShowLacquer] = useState(false);
  const [view, setView] = useState<Stage>("art");
  const [nestStatus, setNestStatus] = useState<NestStatus | null>(null);
  const nestActions = useRef<NestActions | null>(null);
  const [plan, setPlan] = useState<ShellPlan>(initialPlan ?? { sheets: [], placements: [] });
  const [shellMsg, setShellMsg] = useState<string | null>(null);
  const [marquee, setMarquee] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const shapeHit = useMemo(() => {
    const ctx = document.createElement("canvas").getContext("2d");
    const path = new Path2D(SHAPES[design.shape].path);
    return (x: number, y: number) => ctx?.isPointInPath(path, x, y) ?? true;
  }, [design.shape]);
  const orderPattern = useMemo(() => {
    if (!commission) return [];
    const motifs = (Object.entries(commission.motifs) as [MotifId, number][])
      .flatMap(([motif, count]) => Array.from({ length: count }, () => motif));
    const slots = [96, 140, 184].flatMap(y => [88, 130, 172, 214].map(x => ({ x, y })))
      .filter(({ x, y }) => shapeHit(x, y));
    return motifs.map((motif, i) => ({
      ...(slots[Math.floor((i + 0.5) * slots.length / motifs.length)] ?? { x: 150, y: 150 }),
      id: `order-guide-${i}`, motif, s: 0.8, r: 0, pearl: commission.pearl ?? design.pearl,
    }));
  }, [commission, design.pearl, shapeHit]);
  const pattern = BOX_PATTERNS.find(item => item.en === patternName);
  const guides = patternName === "order" ? orderPattern : design.shape === "box"
    ? pattern?.pieces.map((piece, i) => ({ ...piece, id: `pattern-guide-${i}` })) : undefined;
  const svgRef = useRef<SVGSVGElement>(null);
  const drag = useRef<DragState | null>(null);
  const piecesRef = useRef(design.pieces);
  useEffect(() => {
    piecesRef.current = design.pieces;
  }, [design.pieces]);
  const lang = useSave((s) => s.lang);
  const inventory = useSave((s) => s.inventory);
  const money = useSave((s) => s.money);
  const buy = useSave((s) => s.buy);
  const missingFor = useSave((s) => s.missingFor);
  const hasSavedWork = useSave(s => !!s.craftProgress);
  const [confirmReplacement, setConfirmReplacement] = useState(false);
  const cloudUnlocked = useSave(s => s.achievements.includes("first"));

  const counts = countMotifs(design.pieces);
  const missing = missingFor(design);
  const pieceKey = design.pieces.map((piece) => `${piece.id}:${piece.motif}:${piece.s}:${piecePearl(piece, design)}`).join("|");
  useEffect(() => {
    setPlan((prev) => keepPlan(prev, design, ledger));
  }, [pieceKey, design, ledger]);
  const opened = useMemo(() => sheetUse(plan, ledger), [plan, ledger]);
  const usedTotal = Object.values(opened.used).reduce((sum, n) => sum + (n ?? 0), 0);
  const nestLeft = design.pieces.filter((piece) => !plan.placements.some((item) => item.pieceId === piece.id)).length;
  const lackOf = (pearl: PearlId) => ({
    standard: Math.max(0, (opened.fresh[pearl] ?? 0) - (stock[pearl] ?? 0)),
    large: Math.max(0, (opened.freshLarge[pearl] ?? 0) - (stock[largeKey(pearl)] ?? 0)),
  });
  const short = PEARL_LIST.find((pearl) => {
    const lack = lackOf(pearl.id);
    return lack.standard + lack.large > 0;
  });
  const orderLeft = commission
    ? (Object.entries(commission.motifs) as [MotifId, number][]).reduce((sum, [m, n]) => sum + Math.max(0, n - (counts[m] ?? 0)), 0)
    : 0;
  const lacquerReady = !commission || !!design.lacquerChosen;
  const stageOpen = (stage: Stage) =>
    stage === "art" || (design.pieces.length > 0 && (stage === "shell" || nestLeft === 0));
  const goStage = (stage: Stage) => {
    if (!stageOpen(stage)) return;
    if (firstGift && (STAGES.indexOf(stage) !== STAGES.indexOf(view) + 1 || !hasButterfly)) return;
    if (stage === "review" && view === "art") { setView("shell"); window.scrollTo({ top: 0 }); return; }
    if (stage === "review" && view === "shell") { nestActions.current?.confirm(); return; }
    setView(stage);
    window.scrollTo({ top: 0 });
  };
  const readyPlan = (): ShellPlan => {
    const known = new Set(ledger.sheets.map((sheet) => sheet.id));
    const used = new Set(plan.placements.map((item) => item.sheetId));
    return { sheets: plan.sheets.filter((sheet) => used.has(sheet.id) && !known.has(sheet.id)), placements: plan.placements };
  };
  const selPieces = design.pieces.filter((p) => selected.includes(p.id));
  const sel = selPieces.length === 1 ? selPieces[0] : undefined;
  const cost = costFor(design);
  const setSelected = (id?: string) => setSelectedIds(id ? [id] : []);

  const undoStack = useRef<PlacedPiece[][]>([]);
  const [canUndo, setCanUndo] = useState(false);
  const dragStart = useRef<PlacedPiece[] | null>(null);
  const remember = (before: PlacedPiece[]) => {
    undoStack.current.push(before);
    setCanUndo(true);
    if (undoStack.current.length > 30) undoStack.current.shift();
  };
  const update = (pieces: PlacedPiece[]) => {
    if (drag.current) dragStart.current ??= piecesRef.current;
    else remember(piecesRef.current);
    piecesRef.current = pieces;
    setDesign({ ...design, pieces });
  };
  const patch = (id: string, f: (p: PlacedPiece) => PlacedPiece) =>
    update(design.pieces.map((p) => (p.id === id ? f(p) : p)));

  const addMotif = (m: MotifId, position?: { x: number; y: number }) => {
    if (firstGift && !position) {
      if (m === "butterfly" && !hasButterfly) {
        setPlacingButterfly(true);
        setMotifsOpen(false);
        sfx.click();
      }
      return;
    }
    if (design.pieces.length >= MAX_PIECES) return;
    sfx.shellTap();
    let p = newPiece(m, design.pearl);
    const origin =
      sel && sel.motif === m && MOTIFS[m].tile
        ? sel
        : [...design.pieces].reverse().find((x) => x.motif === m && MOTIFS[m].tile);
    if (origin) {
      const slot = nextPatternSlot(origin, design.pieces);
      if (slot && shapeHit(slot.x, slot.y))
        p = {
          ...p,
          ...slot,
          r: origin.r,
          s: origin.s,
          flipX: origin.flipX,
          pearl: origin.pearl ?? design.pearl,
        };
    }
    if (position) p = { ...p, ...position };
    p = capPiece(p, piecePearl(p, design));
    if (!shapeHit(p.x, p.y)) p = { ...p, x: 150, y: 150 };
    update([...design.pieces, p]);
    setSelected(p.id);
  };

  const placeButterfly = (point: { x: number; y: number }) => {
    if (!placingButterfly || !shapeHit(point.x, point.y)) return;
    addMotif("butterfly", point);
    setPlacingButterfly(false);
  };

  const setPieceShell = (ids: string[], pearl: PearlId) => {
    sfx.click();
    update(design.pieces.map((pc) => (ids.includes(pc.id) ? capPiece({ ...pc, pearl }, pearl) : pc)));
  };

  const toLocal = (e: { clientX: number; clientY: number }) => {
    const r = svgRef.current!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * 300, y: ((e.clientY - r.top) / r.height) * 300 };
  };

  const endDrag = () => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    if (d.kind === "marquee") {
      setMarquee(null);
      const r = marqueeRect(d);
      if (r.w < 3 && r.h < 3) {
        if (!d.add) setSelectedIds([]);
        return;
      }
      const hit = piecesRef.current
        .filter((p) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h)
        .map((p) => p.id);
      setSelectedIds([...new Set([...d.base, ...hit])]);
      if (hit.length) sfx.tick();
      return;
    }
    if (dragStart.current) { remember(dragStart.current); dragStart.current = null; }
    if (d.kind !== "move" || d.origins.length !== 1) return;
    const id = d.origins[0].id;
    const pieces = piecesRef.current;
    const snapped = pieces.map((p) => {
      if (p.id !== id) return p;
      const candidate = snapToPattern(p, pieces);
      return shapeHit(candidate.x, candidate.y) ? candidate : p;
    });
    piecesRef.current = snapped;
    setDesign({ ...design, pieces: snapped });
  };

  const removeSelected = () => {
    update(design.pieces.filter((p) => !selected.includes(p.id)));
    setSelectedIds([]);
  };

  const duplicateSelected = () => {
    if (design.pieces.length + selPieces.length > MAX_PIECES) return;
    const copies = selPieces.map(p => {
      const offset = [[22, 14], [-22, -14], [0, 0]].find(([dx, dy]) => shapeHit(p.x + dx, p.y + dy));
      return { ...p, id: uid(), x: offset ? p.x + offset[0] : 150, y: offset ? p.y + offset[1] : 150 };
    });
    update([...design.pieces, ...copies]);
    setSelectedIds(copies.map((c) => c.id));
  };

  const begin = () => {
    setConfirmReplacement(false);
    const result = onStart(readyPlan());
    if (result.ok) { setShellMsg(null); return; }
    sfx.fail();
    setShellMsg(result.large
      ? t(lang, "nest.noLarge", { name: pearlName(lang, result.missing) })
      : t(lang, "design.shellShort", { name: pearlName(lang, result.missing), n: 1 }));
  };

  const capture = (e: React.PointerEvent) => {
    e.stopPropagation();
    try {
      svgRef.current?.setPointerCapture(e.pointerId);
    } catch {
      // 이미 끝난 포인터면 붙잡지 못한다. 드래그는 svg 안에서 계속된다.
    }
  };

  const header = (
    <StepHeader title={t(lang, "design.title")} icon="pencil">
      {view === "shell" ? t(lang, "nest.tip") : view === "review"
        ? (lang === "ko" ? "함에 얹을 무늬와 자개패에서 자를 자리를 모두 정했구나. 마음에 들면 제작을 시작하렴." : "The design and the cuts are ready. If you like how they sit, start crafting.")
        : commission?.id === GIFT_ID ? (lang === "ko"
          ? "문양에서 흰 나비를 고르고, 흑칠함 위에 놓을 자리를 짚어 보렴."
          : "Choose a white butterfly from the motifs, then touch the spot where it should sit on the black lid.")
        : t(lang, commission ? "design.tipCommission" : "design.tipFree")}
    </StepHeader>
  );
  const orderProgress = <>
    <ol className="design-stepper">
      {STAGES.map((stage, i) => {
        const index = STAGES.indexOf(view);
        return (
          <li key={stage}>
            <button
              type="button"
              className={i === index ? "now" : i < index ? "done" : ""}
              disabled={firstGift || !stageOpen(stage)}
              onClick={() => {
                sfx.click();
                goStage(stage);
              }}
            >
              <span className="design-stepper-num">{i < index ? "✓" : i + 1}</span>
              <span>{t(lang, `design.stage${i + 1}`)}</span>
            </button>
          </li>
        );
      })}
    </ol>
    {commission && (
      <div className="design-order-bar" aria-label={t(lang, "design.order")}>
        <div className="design-order-title">
          <UiIcon id="scroll" className="ui-icon-sm" />
          <b>{t(lang, "design.order")}</b>
        </div>
        <div className="design-order-line">
          <UiIcon id="wood" className="ui-icon-sm" />
          <span>{shapeName(lang, commission.shape)}</span>
        </div>
        <div
          className={`design-order-line ${
            lacquerReady && design.lacquer === commission.lacquer ? "is-met" : ""
          }`}
        >
          <UiIcon id="lacquer" className="ui-icon-sm" />
          <span
            className="design-order-lac"
            style={{ background: LACQUERS[commission.lacquer].color }}
            aria-hidden
          />
          <span>
            {lacquerName(lang, commission.lacquer)}
            {lacquerReady && design.lacquer !== commission.lacquer && (
              <small className="design-order-warn"> · {t(lang, "design.lacquerOff")}</small>
            )}
          </span>
        </div>
        {commission.pearl && (
          <div
            className={`design-order-line ${
              pearlShare(design, commission.pearl) >= 0.5 ? "is-met" : ""
            }`}
          >
            <NacreSwatch pearl={commission.pearl} round={false} className="design-order-nacre" />
            <span>{pearlName(lang, commission.pearl)}</span>
          </div>
        )}
        {(Object.entries(commission.motifs) as [MotifId, number][]).map(([m, n]) => (
          <div key={m} className={`design-order-line ${(counts[m] ?? 0) >= n ? "is-met" : ""}`}>
            <MotifIcon motif={m} className="design-order-motif" />
            <span>
              {motifName(lang, m)}{" "}
              <em>
                {counts[m] ?? 0}/{n}
              </em>
            </span>
          </div>
        ))}
      </div>
    )}
  </>;
  const nextAction = (
    <div className="design-action-bar">
      {view === "art" && (
        <Btn
          variant="pink"
          size="lg"
          className="w-full"
          data-lesson="art" data-admire={firstGift && hasButterfly || undefined}
          disabled={design.pieces.length === 0 || firstGift && !hasButterfly}
          onClick={() => goStage("shell")}
        >
          {design.pieces.length === 0 ? t(lang, "design.needMotif") : t(lang, "design.nextShell")}
        </Btn>
      )}
      {view === "shell" && (
        <Btn
          data-lesson="confirmSheet" data-admire={firstGift && nestStatus?.unplaced === 0 || undefined}
          disabled={firstGift && (!nestStatus || nestStatus.unplaced > 0)}
          variant={nestStatus && nestStatus.unplaced === 0 ? "pink" : "gold"}
          size="lg"
          className={`w-full ${nestStatus && nestStatus.unplaced === 0 ? "cta-glow" : ""}`}
          onClick={() => {
            if (nestStatus && nestStatus.unplaced === 0) nestActions.current?.confirm();
            else nestActions.current?.auto();
          }}
        >
          {firstGift || nestStatus?.unplaced === 0
            ? t(lang, "design.nextReview")
            : `${t(lang, "design.autoNest")} (${nestStatus?.unplaced ?? nestLeft})`}
        </Btn>
      )}
      {view === "review" && (
        <Btn
          variant="pink"
          size="lg"
          data-lesson="review"
          className={`w-full ${lacquerReady && !short && missing.length === 0 ? "cta-glow" : ""}`}
          disabled={design.pieces.length === 0 || missing.length > 0 || nestLeft > 0 || !!short}
          onClick={() => {
            if (!lacquerReady) {
              setShowLacquer(true);
              setView("art");
              setTimeout(() => document.getElementById("design-lacquer")?.scrollIntoView({ block: "center" }), 0);
              return;
            }
            if (hasSavedWork) setConfirmReplacement(true);
            else begin();
          }}
        >
          {!lacquerReady
            ? t(lang, "design.pickLacquer")
            : nestLeft > 0
              ? t(lang, "design.needNest")
              : t(lang, "design.startSheets", { n: usedTotal })}
        </Btn>
      )}
    </div>
  );
  let designLesson: Lesson | undefined;
  if (view === "art") {
    if (!hasButterfly) {
      designLesson = placingButterfly ? "placeButterfly" : wide || motifsOpen ? "butterfly" : "motifs";
    }
  } else if (view === "review") {
    designLesson = confirmReplacement ? "replaceWork" : short || missing.length ? "buyMaterial" : "review";
  }
  return (
    <LessonGate showOutsideTutorial={visitor} lookFirst={view === "art" ? (visitor ? "visitorBrief" : "order") : undefined} lesson={visitor ? undefined : designLesson} untilComplete>
      {view === "shell" ? (
        <NestStep
          embedded
          toolsHeading={header}
          progressHeading={orderProgress}
          nextAction={nextAction}
          design={design}
          ledger={ledger}
          stock={stock}
          orderPearl={commission?.pearl}
          initial={plan}
          confirmLabel={t(lang, "design.nextReview")}
          hideConfirm
          actionRef={nestActions}
          onStatus={setNestStatus}
          onChange={setPlan}
          onConfirm={(next) => {
            setPlan(next);
            setShellMsg(null);
            setView("review");
            window.scrollTo({ top: 0 });
            return { ok: true };
          }}
        />
      ) : (
        <BenchLayout
          tools={<>
            {header}
            {view === "art" && (
              <div className="design-tool-tabs" data-visitor-tool={visitor ? (!lacquerReady || design.pearl !== commission?.pearl ? "base" : orderLeft ? "motif" : undefined) : undefined}>
                <ToolDrawer lesson="motifs" open={motifsOpen} onOpenChange={setMotifsOpen} label={lang === "ko" ? "문양" : "Motifs"} closeLabel={t(lang, "common.close")} onPickClose>
                  <div className="panel flex flex-col gap-3 py-3">
                {commission && !firstGift && <button className="opt-btn" type="button" aria-pressed={patternName === "order"} onClick={() => setPatternName(patternName === "order" ? null : "order")}>{lang === "ko" ? "주문 도안 겹쳐 보기" : "Trace the order pattern"}</button>}
                {!commission && design.shape === "box" && <fieldset>
                  <legend className="label">{lang === "ko" ? "따라 놓을 보석함 도안" : "Jewel box tracing patterns"}</legend>
                  <div className="box-patterns">
                    {BOX_PATTERNS.map(pattern => {
                      const pieces = pattern.pieces.map((piece, i) => ({ ...piece, id: `pattern-${i}` }));
                      return <button key={pattern.en} type="button" aria-pressed={patternName === pattern.en} onClick={() => {
                        setPatternName(patternName === pattern.en ? null : pattern.en);
                        svgRef.current?.scrollIntoView({ block: "center" });
                      }}>
                        <Artwork design={{ ...design, pieces }} className="pattern-preview" shimmer={false} />
                        <span>{pattern[lang]}</span>
                      </button>;
                    })}
                  </div>
                </fieldset>}
                {commission && (
                  <div className="design-order-motifs">
                    <div className="label flex items-center justify-between gap-2">
                      <span>{t(lang, "design.orderMotifs")}</span>
                      <small className={orderLeft === 0 ? "text-[var(--mint-deep)]" : "text-[var(--red)]"}>
                        {orderLeft === 0 ? t(lang, "design.orderDone") : t(lang, "design.orderLeft", { n: orderLeft })}
                      </small>
                    </div>
                    <div className="grid grid-cols-4 gap-2">
                      {(Object.entries(commission.motifs) as [MotifId, number][]).map(([m, n]) => (
                        <button
                          key={m}
                          data-lesson={m === "butterfly" ? "butterfly" : undefined}
                          disabled={design.pieces.length >= MAX_PIECES || firstGift && hasButterfly} className={`motif-btn ${(counts[m] ?? 0) >= n ? "on" : ""}`}
                          onClick={() => addMotif(m)}
                          title={motifMeaning(lang, m)}
                        >
                          <MotifIcon motif={m} pearl={design.pearl} className="h-9 w-9" />
                          <span>
                            {motifName(lang, m)} {counts[m] ?? 0}/{n}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                <div>
                  <div className="label">{t(lang, "design.motifs", { n: design.pieces.length, max: MAX_PIECES })}</div>
                  <div className="grid grid-cols-4 gap-2">
                    {(cloudUnlocked ? [...SHAPE_MOTIFS, MOTIFS.cloudLine] : SHAPE_MOTIFS).map((m) => (
                      <button key={m.id} disabled={design.pieces.length >= MAX_PIECES || firstGift && (m.id !== "butterfly" || hasButterfly)} className="motif-btn" onClick={() => addMotif(m.id)} title={motifMeaning(lang, m.id)}>
                        <MotifIcon motif={m.id} pearl={design.pearl} className="h-9 w-9" />
                        <span>{motifName(lang, m.id)}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="label">{t(lang, "design.patternMotifs")}</div>
                  <div className="grid grid-cols-4 gap-2">
                    {PATTERN_MOTIFS.map((m) => (
                      <button key={m.id} disabled={design.pieces.length >= MAX_PIECES || firstGift && (m.id !== "butterfly" || hasButterfly)} className="motif-btn" onClick={() => addMotif(m.id)} title={motifMeaning(lang, m.id)}>
                        <MotifIcon motif={m.id} pearl={design.pearl} className="h-9 w-9" />
                        <span>{motifName(lang, m.id)}</span>
                      </button>
                    ))}
                  </div>
                </div>
                  </div>
                </ToolDrawer>
                <ToolDrawer lesson="base" initiallyOpen={showLacquer && !lacquerReady} label={lang === "ko" ? "바탕과 재료" : "Base & materials"} closeLabel={t(lang, "common.close")}>
                  <div className="panel flex flex-col gap-3 py-3">
                {!commission && (
                  <div>
                    <div className="label">{t(lang, "design.shape")}</div>
                    <div className="grid grid-cols-4 gap-2">
                      {SHAPE_LIST.map((s) => (
                        <button
                          key={s.id}
                          className={`opt-btn ${design.shape === s.id ? "on" : ""}`}
                          onClick={() => {
                            sfx.click();
                            const ctx = document.createElement("canvas").getContext("2d");
                            const path = new Path2D(s.path);
                            const pieces = design.pieces.map(p => ctx && !ctx.isPointInPath(path, p.x, p.y) ? { ...p, x: 150, y: 150 } : p);
                            undoStack.current = [];
                            setCanUndo(false);
                            setDesign({ ...design, shape: s.id, pieces });
                          }}
                        >
                          <Artwork design={{ ...design, shape: s.id, pieces: [] }} className="h-12 w-12" shimmer={false} />
                          <span>{shapeName(lang, s.id)}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div id="design-lacquer">
                  <div className="label flex items-center justify-between gap-2">
                    <span>{t(lang, "design.lacquer")}</span>
                    {!lacquerReady && <small className="text-[var(--red)]">{t(lang, "design.pickLacquer")}</small>}
                  </div>
                  <div className="grid grid-cols-4 gap-2">
                    {LACQUER_LIST.map((l) => (
                      <button
                        key={l.id}
                        className={`opt-btn ${lacquerReady && design.lacquer === l.id ? "on" : ""}`}
                        onClick={() => {
                          sfx.click();
                          setDesign({ ...design, lacquer: l.id, lacquerChosen: true });
                        }}
                      >
                        <span
                          className="lacquer-swatch"
                          style={
                            {
                              "--lac-light": l.light,
                              "--lac-mid": l.color,
                              "--lac-deep": l.deep,
                            } as CSSProperties
                          }
                        />
                        <span>{lacquerName(lang, l.id)}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="label">{t(lang, "design.newPearl")}</div>
                  <div className="grid grid-cols-2 gap-2">
                    {PEARL_LIST.map((p) => (
                      <button
                        key={p.id}
                        className={`opt-btn row ${design.pearl === p.id ? "on" : ""}`}
                        onClick={() => {
                          sfx.click();
                          setDesign({ ...design, pearl: p.id });
                        }}
                      >
                        <NacreSwatch pearl={p.id} className="swatch lg shrink-0" />
                        <span className="text-left">
                          {pearlName(lang, p.id)}
                          <br />
                          <small>{t(lang, "design.shellStock", { n: inventory[p.material], large: inventory[p.largeMaterial] })}</small>
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                  </div>
                </ToolDrawer>
              </div>
            )}
            {view === "review" && (
            <div className="panel py-3">
              <div className="label">{t(lang, "design.materials")}</div>
              <div className="material-costs grid gap-1.5 text-sm">
                {(Object.entries(cost) as [MaterialId, number][]).map(([k, n]) => (
                  <div key={k} className={`mat flex items-center justify-between gap-2 ${inventory[k] < n ? "lack" : ""}`}>
                    <span className="min-w-0">
                      <UiIcon id={MATERIAL_ICONS[k]} className="ui-icon-sm" /> {lang === "ko" ? materialName(lang, k).split(" ")[0] : materialName(lang, k)} {inventory[k]}/{n}
                    </span>
                    <button
                      className="mat-buy" data-lesson={inventory[k] < n ? "buyMaterial" : undefined}
                      disabled={money < MATERIALS[k].price}
                      title={t(lang, "design.buyPack", { n: MATERIALS[k].pack })}
                      onClick={() => {
                        if (buy(k)) sfx.coin();
                        else sfx.fail();
                      }}
                    >
                      <Coin /> {MATERIALS[k].price}
                    </button>
                  </div>
                ))}
                {design.pieces.length > 0 &&
                  [...new Set(design.pieces.map((piece) => piecePearl(piece, design)))].map((pearl) => {
                    const lack = lackOf(pearl);
                    const def = PEARL_LIST.find((p) => p.id === pearl)!;
                    return (
                      <div key={pearl} className={`mat shell-use flex flex-col gap-1 col-span-full ${lack.standard + lack.large > 0 ? "lack" : ""}`}>
                        <div className="flex items-center justify-between gap-2">
                          <span className="flex min-w-0 items-center gap-1">
                            <NacreSwatch pearl={pearl} className="swatch shrink-0" />
                            <b>{pearlName(lang, pearl)}</b>
                            <span>· {t(lang, "design.shellUse", { n: opened.used[pearl] ?? 0 })}</span>
                          </span>
                        </div>
                        <span className="text-xs leading-snug">
                          {t(lang, "design.shellUseDetail", {
                            reused: opened.reused[pearl] ?? 0,
                            fresh: opened.fresh[pearl] ?? 0,
                            large: opened.freshLarge[pearl] ?? 0,
                          })}
                        </span>
                        <span className="text-xs leading-snug">
                          {t(lang, "design.shellStock", { n: stock[pearl] ?? 0, large: stock[largeKey(pearl)] ?? 0 })}
                        </span>
                        {lack.standard + lack.large > 0 && (
                          <span className="text-xs text-[var(--red)]">
                            {lack.standard > 0 && t(lang, "design.shellShort", { name: pearlName(lang, pearl), n: lack.standard })}
                            {lack.large > 0 && ` ${t(lang, "nest.noLarge", { name: pearlName(lang, pearl) })}`}
                          </span>
                        )}
                        <div className="grid grid-cols-2 gap-1.5">
                          {([def.material, def.largeMaterial] as MaterialId[]).map((k, i) => (
                            <button
                              key={k}
                              className="mat-buy" data-lesson={(i === 0 ? lack.standard : lack.large) > 0 ? "buyMaterial" : undefined}
                              disabled={money < MATERIALS[k].price}
                              title={t(lang, "design.buyPack", { n: MATERIALS[k].pack })}
                              onClick={() => {
                                if (buy(k)) sfx.coin();
                                else sfx.fail();
                              }}
                            >
                              {t(lang, i === 0 ? "design.buyStandard" : "design.buyLarge")} +{MATERIALS[k].pack} · <Coin /> {MATERIALS[k].price}
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })}
              </div>
              <p className="mt-2 text-sm text-[var(--brown)]">{t(lang, "design.shellNote")}</p>
              {missing.length > 0 && <div className="mt-2 text-sm text-[var(--red)]">{t(lang, "design.lack")}</div>}
              {shellMsg && <div className="mt-2 text-sm text-[var(--red)]">{shellMsg}</div>}
            </div>
            )}
          </>}
          progress={<>
            {orderProgress}
            {view === "art" && <>
              <div className="design-sel-slot">
              {sel ? (
                <div className="panel flex flex-col gap-2 py-2">
                  <div className="flex items-center justify-between gap-1">
                    <span className="flex items-center gap-1 text-sm text-[var(--brown)]">
                      <MotifIcon motif={sel.motif} pearl={piecePearl(sel, design)} className="h-6 w-6" />
                      {motifName(lang, sel.motif)}
                    </span>
                    <div className="flex gap-1">
                      <Btn
                        size="sm"
                        variant="cream"
                        onClick={() => {
                          sfx.click();
                          patch(sel.id, (p) => ({ ...p, flipX: !p.flipX }));
                        }}
                      >
                        {t(lang, "design.flip")}
                      </Btn>
                      <Btn
                        size="sm"
                        variant="lavender"
                        disabled={design.pieces.length >= MAX_PIECES}
                        onClick={() => {
                          let c: PlacedPiece = {
                            ...sel,
                            id: uid(),
                            x: Math.min(285, sel.x + 22),
                            y: Math.min(285, sel.y + 14),
                          };
                          if (MOTIFS[sel.motif].tile) {
                            const slot = nextPatternSlot(sel, design.pieces);
                            if (slot) c = { ...c, ...slot };
                          }
                          update([...design.pieces, c]);
                          setSelected(c.id);
                        }}
                      >
                        {MOTIFS[sel.motif].tile ? t(lang, "design.chain") : t(lang, "design.dup")}
                      </Btn>
                      <Btn
                        size="sm"
                        variant="pink"
                        onClick={() => {
                          update(design.pieces.filter((p) => p.id !== sel.id));
                          setSelected(undefined);
                        }}
                      >
                        🗑
                      </Btn>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs text-[var(--brown-light)]">{t(lang, "design.pieceShell")}</span>
                    {PEARL_LIST.map((p) => (
                      <button
                        key={p.id}
                        className={`pearl-pick ${piecePearl(sel, design) === p.id ? "on" : ""}`}
                        title={pearlName(lang, p.id)}
                        onClick={() => setPieceShell([sel.id], p.id)}
                      >
                        <NacreSwatch pearl={p.id} className="swatch" />
                      </button>
                    ))}
                  </div>
                  <SizeNote piece={sel} pearl={piecePearl(sel, design)} lang={lang} />
                </div>
              ) : selPieces.length > 1 ? (
                <div className="panel flex flex-col gap-2 py-2">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-sm text-[var(--brown)]">{t(lang, "design.multi", { n: selPieces.length })}</span>
                    <div className="flex gap-1">
                      <Btn
                        size="sm"
                        variant="cream"
                        onClick={() => {
                          sfx.click();
                          update(
                            design.pieces.map((pc) =>
                              selected.includes(pc.id) ? { ...pc, flipX: !pc.flipX } : pc,
                            ),
                          );
                        }}
                      >
                        {t(lang, "design.flip")}
                      </Btn>
                      <Btn
                        size="sm"
                        variant="lavender"
                        disabled={design.pieces.length + selPieces.length > MAX_PIECES}
                        onClick={duplicateSelected}
                      >
                        {t(lang, "design.dup")}
                      </Btn>
                      <Btn size="sm" variant="pink" onClick={removeSelected}>
                        🗑
                      </Btn>
                      <Btn size="sm" variant="cream" onClick={() => setSelectedIds([])}>
                        ✕
                      </Btn>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs text-[var(--brown-light)]">{t(lang, "design.pieceShell")}</span>
                    {PEARL_LIST.map((p) => (
                      <button
                        key={p.id}
                        className={`pearl-pick ${selPieces.every((pc) => piecePearl(pc, design) === p.id) ? "on" : ""}`}
                        title={pearlName(lang, p.id)}
                        onClick={() => setPieceShell(selected, p.id)}
                      >
                        <NacreSwatch pearl={p.id} className="swatch" />
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="panel flex h-full items-center justify-center py-2 text-center text-xs text-[var(--brown-light)]">
                  {t(lang, "design.selectHint")}
                </div>
              )}
              </div>
              <button className="demo-undo" disabled={!canUndo} onClick={() => {
                const pieces = undoStack.current.pop();
                setCanUndo(undoStack.current.length > 0);
                if (pieces) { piecesRef.current = pieces; setDesign({ ...design, pieces }); setSelectedIds([]); }
              }}>{t(lang, "nest.undo")}</button>
            </>}
          </>}
          next={<>
            {nextAction}
          </>}
        >
          {view === "review" && (
            <div className="panel flex flex-col items-center gap-2 py-3">
              <div className="label self-start">{t(lang, "design.reviewTitle")}</div>
              <Artwork
                design={design}
                surface={lacquerReady || visitor ? "lacquer" : "wood"}
                className="pointer-events-none aspect-square w-3/5 max-w-[240px]"
              />
              <p className="text-center text-sm text-[var(--brown)]">{t(lang, "design.allNested")}</p>
              <Btn size="sm" variant="cream" disabled={firstGift} onClick={() => goStage("shell")}>
                {t(lang, "design.editLayout")}
              </Btn>
            </div>
          )}
          {view === "art" && (
            <div className="workbench sketch-paper">
              <svg
                ref={svgRef}
                data-lesson={placingButterfly ? "placeButterfly" : undefined}
                role={placingButterfly ? "button" : undefined}
                tabIndex={placingButterfly ? 0 : undefined}
                aria-label={placingButterfly ? (lang === "ko" ? "흑칠함에 나비 놓기" : "Place butterfly on the lid") : undefined}
                onKeyDown={e => {
                  if (placingButterfly && (e.key === "Enter" || e.key === " ")) {
                    e.preventDefault();
                    placeButterfly({ x: 150, y: 150 });
                  }
                }}
                onClick={e => { if (placingButterfly) placeButterfly(toLocal(e)); }}
                viewBox="0 0 300 300"
                className="aspect-square w-full"
                style={{ touchAction: "none" }}
                onPointerMove={(e) => {
                  const d = drag.current;
                  if (!d) return;
                  const p = toLocal(e);
                  if (d.kind === "marquee") {
                    d.x1 = Math.max(0, Math.min(300, p.x));
                    d.y1 = Math.max(0, Math.min(300, p.y));
                    setMarquee(marqueeRect(d));
                    return;
                  }
                  if (d.kind === "move") {
                    let dx = p.x - d.sx;
                    let dy = p.y - d.sy;
                    for (const o of d.origins) {
                      dx = Math.max(10 - o.x, Math.min(290 - o.x, dx));
                      dy = Math.max(10 - o.y, Math.min(290 - o.y, dy));
                    }
                    if (d.origins.some(o => !shapeHit(o.x + dx, o.y + dy))) return;
                    const at = new Map(d.origins.map((o) => [o.id, o]));
                    update(
                      piecesRef.current.map((pc) => {
                        const o = at.get(pc.id);
                        return o ? { ...pc, x: o.x + dx, y: o.y + dy } : pc;
                      }),
                    );
                    return;
                  }
                  const piece = piecesRef.current.find((pc) => pc.id === d.id);
                  if (!piece) return;
                  if (d.kind === "scale") {
                    const dist = Math.hypot(p.x - piece.x, p.y - piece.y);
                    if (d.startDist < 1) return;
                    const cap = maxScaleFor(piece.motif, piecePearl(piece, design));
                    const next = Math.max(MIN_S, Math.min(cap, +((d.startS * dist) / d.startDist).toFixed(3)));
                    patch(d.id, (pc) => ({ ...pc, s: next }));
                    return;
                  }
                  const ang = angleAt(piece.x, piece.y, p.x, p.y);
                  let r = d.startR + (ang - d.startAngle);
                  r = ((r % 360) + 360) % 360;
                  patch(d.id, (pc) => ({ ...pc, r: +r.toFixed(1) }));
                }}
                onPointerUp={endDrag}
                onPointerCancel={endDrag}
                onPointerDown={(e) => {
                  if (placingButterfly) return;
                  e.currentTarget.setPointerCapture(e.pointerId);
                  const l = toLocal(e);
                  const add = e.shiftKey || e.metaKey || e.ctrlKey;
                  drag.current = { kind: "marquee", x0: l.x, y0: l.y, x1: l.x, y1: l.y, add, base: add ? selected : [] };
                }}
              >
                <Artwork
                  inline
                  ghosts={guides}
                  design={design}
                  surface={lacquerReady || visitor ? "lacquer" : "wood"}
                  selectedIds={selected}
                  onPiecePointerDown={(e, p) => {
                    capture(e);
                    const l = toLocal(e);
                    let ids = selected;
                    if (e.shiftKey || e.metaKey || e.ctrlKey) {
                      ids = selected.includes(p.id) ? selected.filter((x) => x !== p.id) : [...selected, p.id];
                      setSelectedIds(ids);
                      if (!ids.includes(p.id)) return;
                    } else if (!selected.includes(p.id)) {
                      ids = [p.id];
                      setSelectedIds(ids);
                    }
                    drag.current = {
                      kind: "move",
                      sx: l.x,
                      sy: l.y,
                      origins: piecesRef.current.filter((pc) => ids.includes(pc.id)).map((pc) => ({ id: pc.id, x: pc.x, y: pc.y })),
                    };
                    sfx.tick();
                  }}
                />
                {marquee && (
                  <rect
                    x={marquee.x}
                    y={marquee.y}
                    width={marquee.w}
                    height={marquee.h}
                    fill="rgba(226,194,122,0.14)"
                    stroke="#c4a05a"
                    strokeWidth="1.2"
                    strokeDasharray="4 3"
                    className="pointer-events-none"
                  />
                )}
                {sel && (
                  <PieceEditChrome
                    piece={sel}
                    onScaleStart={(e) => {
                      capture(e);
                      const l = toLocal(e);
                      const dist = Math.hypot(l.x - sel.x, l.y - sel.y);
                      drag.current = { kind: "scale", id: sel.id, startDist: Math.max(1, dist), startS: sel.s };
                      sfx.tick();
                    }}
                    onRotateStart={(e) => {
                      capture(e);
                      const l = toLocal(e);
                      drag.current = {
                        kind: "rotate",
                        id: sel.id,
                        startAngle: angleAt(sel.x, sel.y, l.x, l.y),
                        startR: sel.r,
                      };
                      sfx.tick();
                    }}
                  />
                )}
              </svg>
            </div>
          )}
        </BenchLayout>
      )}
      {confirmReplacement && <Modal onClose={() => setConfirmReplacement(false)}>
        <p>{lang === "ko" ? "이 작품을 시작하면 이어 만들던 작품을 대신합니다. 아직 자르지 않은 자개 자리는 다시 쓸 수 있습니다." : "Starting this piece will replace your saved work. Uncut shell areas can be used again."}</p>
        <div className="mt-3 flex gap-2">
          <Btn variant="cream" onClick={() => setConfirmReplacement(false)}>{t(lang, "common.cancel")}</Btn>
          <Btn variant="gold" data-lesson="replaceWork" onClick={begin}>{lang === "ko" ? "새 작품 시작" : "Start new piece"}</Btn>
        </div>
      </Modal>}
    </LessonGate>
  );
}

function SizeNote({ piece, pearl, lang }: { piece: PlacedPiece; pearl: PearlId; lang: Locale }) {
  const cap = maxScaleFor(piece.motif, pearl);
  const text =
    cap < MAX_S && piece.s >= cap - 0.005
      ? t(lang, "design.maxSize")
      : needsLargeSheet(piece, pearl)
        ? t(lang, "design.needLarge")
        : "\u00a0";
  return <div className="text-xs leading-snug text-[var(--brown)]">{text}</div>;
}

const CORNER_CURSORS = ["nwse-resize", "nesw-resize", "nwse-resize", "nesw-resize"] as const;

function PieceEditChrome({
  piece,
  onScaleStart,
  onRotateStart,
}: {
  piece: PlacedPiece;
  onScaleStart: (e: React.PointerEvent) => void;
  onRotateStart: (e: React.PointerEvent) => void;
}) {
  const box = motifLocalBox(piece.motif);
  const corners = [
    [box.x, box.y],
    [box.x + box.w, box.y],
    [box.x + box.w, box.y + box.h],
    [box.x, box.y + box.h],
  ].map(([lx, ly]) => localToWorld(piece, lx, ly));
  const topMid = localToWorld(piece, box.x + box.w / 2, box.y);
  const rot = localToWorld(piece, box.x + box.w / 2, box.y - 20 / Math.max(piece.s, 0.6));
  const hs = 5.5;

  return (
    <g className="piece-edit-chrome" style={{ pointerEvents: "auto" }}>
      <polygon
        points={corners.map((c) => `${c.x},${c.y}`).join(" ")}
        fill="none"
        stroke="#e2c27a"
        strokeWidth="1.4"
        strokeDasharray="4 3"
        className="pointer-events-none"
      />
      <line
        x1={topMid.x}
        y1={topMid.y}
        x2={rot.x}
        y2={rot.y}
        stroke="#e2c27a"
        strokeWidth="1.4"
        className="pointer-events-none"
      />
      <circle
        cx={rot.x}
        cy={rot.y}
        r="7"
        fill="#fffdf8"
        stroke="#c4a05a"
        strokeWidth="1.6"
        style={{ cursor: "grab" }}
        onPointerDown={onRotateStart}
      />
      <path
        d="M0 -3.4 A3.4 3.4 0 1 1 -3.4 0 M-5.1 0.4 L-3.4 -1.4 L-1.7 0.4"
        transform={`translate(${rot.x} ${rot.y}) rotate(${piece.r})`}
        fill="none"
        stroke="#8a6a3a"
        strokeWidth="1.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="pointer-events-none"
      />
      {corners.map((c, i) => (
        <rect
          key={i}
          x={c.x - hs}
          y={c.y - hs}
          width={hs * 2}
          height={hs * 2}
          rx="1.5"
          fill="#fffdf8"
          stroke="#c4a05a"
          strokeWidth="1.5"
          style={{ cursor: CORNER_CURSORS[i] }}
          onPointerDown={onScaleStart}
        />
      ))}
    </g>
  );
}
