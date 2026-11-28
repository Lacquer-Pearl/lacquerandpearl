"use client";

import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import Artwork, { HempWeave } from "@/components/Artwork";
import { SHAPES } from "@/lib/data";
import type { Design } from "@/lib/game";
import { t } from "@/lib/i18n";
import { sfx } from "@/lib/sound";
import { useSave } from "@/lib/store";
import BenchLayout from "./BenchLayout";
import { StepHeader } from "./common";
import { claimCraftPointer, releaseCraftPointer, useBlockCraftScroll } from "./craftTouch";
import LessonGate from "./LessonGate";

type Phase = "ground" | "roll" | "trim" | "lay" | "seal";
const instructions = {
  ground: ["백골 위에 아이보리빛 토회칠을 펴 바르는 중이에요.", "Spreading an ivory ground coat over the wood."],
  roll: ["왼쪽 두루마리를 잡고 백골의 오른쪽 끝까지 펼쳐 주세요.", "Drag the roll from the left past the right edge of the wood."],
  trim: ["가위나 점선을 오른쪽으로 끌어 가장자리 표시를 지나게 하세요.", "Slide the scissors or dashed line right, just past the marked edge."],
  cut: ["백골을 덮을 만큼 펼쳤어요. 가위 아래의 ‘자르기’를 누르세요.", "The sheet covers the wood. Press Cut beneath the scissors."],
  lay: ["자른 삼베를 백골 위에 올리고 있어요.", "Laying the cut sheet onto the wood."],
  seal: ["삼베에 갈색 생칠이 스며들고 있어요.", "A coat of raw lacquer is soaking into the weave."],
};
const VIEW_X = -46;
const VIEW_Y = -14;
const SIZE = 392;
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(n, max));

export default function ClothStep({ design, onDone }: { design: Design; onDone: () => void }) {
  const lang = useSave(s => s.lang);
  const ko = lang === "ko";
  const [phase, setPhase] = useState<Phase>("ground");
  const [width, setWidth] = useState(0);
  const [cutWidth, setCutWidth] = useState(0);
  const [bounds, setBounds] = useState({ x: 30, y: 55, width: 240, height: 190 });
  const shape = SHAPES[design.shape].path;
  const measure = useCallback((path: SVGPathElement | null) => {
    if (path) {
      const { x, y, width, height } = path.getBBox();
      setBounds({ x, y, width, height });
    }
  }, []);
  const svg = useRef<SVGSVGElement>(null);
  const pointer = useRef<number | null>(null);
  const offset = useRef(0);
  useBlockCraftScroll(svg);
  const uid = useId();
  const left = bounds.x - 10;
  const top = bounds.y - 7;
  const bottom = bounds.y + bounds.height + 5;
  const required = bounds.width + 10;
  const limit = required + 24;
  const rolled = left + width;
  const scissorX = left + cutWidth;
  const ready = phase === "trim" && cutWidth >= required;
  const handle = phase === "roll" || phase === "trim";
  const status = ready ? "cut" : phase;
  const automatic = phase === "lay" || phase === "seal";

  useEffect(() => {
    if (phase === "roll" || phase === "trim") return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const duration = phase === "ground" ? 1300 : phase === "lay" ? 850 : 1450;
    const timer = window.setTimeout(() => {
      if (phase === "ground") setPhase("roll");
      else if (phase === "lay") setPhase("seal");
      else onDone();
    }, reduce ? 220 : duration);
    return () => window.clearTimeout(timer);
  }, [phase, onDone]);

  function adjust(next: number, finish: boolean) {
    if (phase === "roll") {
      const spread = clamp(next, 0, limit);
      setWidth(spread);
      if (finish && spread >= required - 4) {
        setWidth(Math.max(required + 6, spread));
        setCutWidth(required * 0.76);
        setPhase("trim");
      }
    } else if (phase === "trim") {
      const position = clamp(next, 0, width);
      setCutWidth(position >= required - 4 && position < required ? required : position);
    }
  }

  function localX(e: PointerEvent) {
    const rect = svg.current!.getBoundingClientRect();
    return VIEW_X + (e.clientX - rect.left) * SIZE / rect.width;
  }
  function grab(e: PointerEvent<SVGGElement>) {
    if (e.button !== 0 || !claimCraftPointer(e, pointer, svg.current)) return;
    offset.current = localX(e) - (phase === "roll" ? width : cutWidth);
    e.currentTarget.focus({ preventScroll: true });
  }
  function keyMove(e: KeyboardEvent<SVGGElement>) {
    const current = phase === "roll" ? width : cutWidth;
    const max = phase === "roll" ? limit : width;
    const values: Record<string, number> = { ArrowRight: current + 12, ArrowLeft: current - 12, Home: 0, End: max };
    if (!(e.key in values)) return;
    e.preventDefault();
    adjust(values[e.key], true);
  }

  const sliderProps = {
    role: "slider", tabIndex: 0, "aria-label": phase === "roll" ? (ko ? "두루마리 펼치기" : "Unroll the cloth") : (ko ? "삼베 자를 위치" : "Cut position"),
    "aria-valuemin": 0, "aria-valuemax": Math.ceil(phase === "roll" ? limit : width),
    "aria-valuenow": Math.round(phase === "roll" ? width : cutWidth), onPointerDown: grab, onKeyDown: keyMove,
  };
  const lesson = phase === "roll" ? "cloth" : phase === "trim" ? (ready ? "clothSnip" : "clothLine") : undefined;

  return <LessonGate lesson={lesson}><BenchLayout
    tools={<StepHeader title={t(lang, "cloth.title")} icon="hemp">{t(lang, "cloth.tip")}</StepHeader>}
    progress={<p role="status" className="panel cloth-status">{instructions[status][ko ? 0 : 1]}</p>}>
    <div className="workbench"><div className="cloth-table" data-phase={phase}>
      <svg ref={svg} viewBox={`${VIEW_X} ${VIEW_Y} ${SIZE} ${SIZE}`} className="craft-touch-area cloth-board"
        onPointerMove={e => { if (e.pointerId === pointer.current) adjust(localX(e) - offset.current, false); }}
        onPointerUp={e => { if (releaseCraftPointer(e, pointer)) adjust(localX(e) - offset.current, true); }}
        onPointerCancel={e => releaseCraftPointer(e, pointer)}
        onLostPointerCapture={e => releaseCraftPointer(e, pointer)}>
        <defs>
          <clipPath id={uid + "base"}><path d={shape} /></clipPath>
          <HempWeave id={uid + "weave"} />
          <linearGradient id={uid+"roll"}><stop stopColor="#8c7551"/><stop offset=".32" stopColor="#ebd8af"/>
            <stop offset=".58" stopColor="#fff0cc"/><stop offset="1" stopColor="#a78a5e"/></linearGradient>
        </defs>
        <Artwork design={design} surface="wood" showPieces={false} inline shimmer={false} />
        <path ref={measure} d={shape} fill="none" stroke="#64503c" strokeWidth="1.5" />
        <g clipPath={`url(#${uid}base)`}>
          <rect className="cloth-ground" x="0" width="300" height="300" fill="#e8ddc7" />
        </g>
        {handle && <>
          <rect x={left} y={top} width={width} height={bottom-top} fill={`url(#${uid}weave)`} stroke="#927852" strokeWidth=".8"/>
          <clipPath id={uid+"spread"}><rect x={left} y={top} width={width} height={bottom-top}/></clipPath>
          <path clipPath={`url(#${uid}spread)`} d={shape} fill="none" stroke="#796341" strokeOpacity=".64" strokeDasharray="2 3" strokeWidth="1.5"/>
          <g transform={`translate(${rolled} 0)`} {...(phase === "roll" ? sliderProps : {})} data-lesson={phase === "roll" ? "cloth" : undefined}>
            <rect x="-7" y={top-2} width="14" height={bottom-top+4} rx="5" fill={`url(#${uid}roll)`} stroke="#746044" />
            <ellipse cy={top} rx="7" ry="3" fill="#eedcb2" stroke="#927852" /><ellipse cy={top} rx="2.8" ry="1.3" fill="#7b6042" />
            {phase === "roll" && <rect className="cloth-grip" x="-20" y={top-5} width="40" height={bottom-top+10} />}
          </g>
          <path d={`M${left+required} ${top-7}v-4 m-4 -2 4 5 4 -5 M${left+required} ${bottom+2}v8`}
            stroke="#ffe4a2" strokeWidth="2" fill="none" />
          {phase === "roll" && <path d={`M${rolled+10} 144h19l-5 -5m5 5-5 5`} stroke="#fff4c6" strokeWidth="2.5" fill="none" />}
          {phase === "trim" && <g transform={`translate(${scissorX} 0)`} data-lesson="clothLine" {...sliderProps}>
            <path d={`M0 ${top}V${bottom+12}`} stroke="#fff6dd" strokeWidth="3.4"/>
            <path d={`M0 ${top}V${bottom+12}`} stroke="#463125" strokeWidth="1.7" strokeDasharray="4 3"/>
            <g transform={`translate(0 ${bottom+16})`} strokeLinejoin="round">
              <path d="M-5 6 5 -13 1 -2 -2 6 M5 6 -5 -13 -1 -2 2 6" fill="#e8e5d9" stroke="#393d3d" strokeWidth="1.4"/>
              <g fill="none" stroke="#d8a649" strokeWidth="3"><ellipse cx="-5" cy="8" rx="3.8" ry="4.8"/><ellipse cx="5" cy="8" rx="3.8" ry="4.8"/></g>
              <circle cy="1" r="1.5" fill="#936b2f"/>
            </g>
            <rect className="cloth-grip" x="-22" y={top-3} width="44" height={bottom-top+35}/>
          </g>}
        </>}
        {automatic && <>
          <g clipPath={`url(#${uid}base)`}>
            <path d={shape} fill={`url(#${uid}weave)`}/>
            {phase === "seal" && <rect className="cloth-sealer" width="300" height="300" fill="#784823" opacity=".58" />}
          </g>
          {phase === "lay" && <rect className="cloth-settle" x={left} y={top} width={cutWidth} height={bottom-top}
            fill={`url(#${uid}weave)`} stroke="#a98b5f" />}
        </>}
      </svg>
      {phase === "trim" && <button type="button" data-lesson="clothSnip" className="cloth-snip"
        style={{ left: `${100*(scissorX - VIEW_X)/SIZE}%`, top: `${100*(bottom+35 - VIEW_Y)/SIZE}%` }}
        disabled={!ready} onClick={() => { sfx.cut(); setPhase("lay"); }}>{ko ? "자르기" : "Cut"}</button>}
    </div></div>
  </BenchLayout></LessonGate>;
}
