"use client";

import { useSave, useUI } from "@/lib/store";
import { GIFT_ID } from "@/lib/workshopStory";
import Avatar from "@/components/Avatar";
import { Meter } from "@/components/ui";
import UiIcon, { type UiIconId } from "@/components/UiIcon";
import type { CustomerDef } from "@/lib/data";
import { createContext, useContext } from "react";
import { t } from "@/lib/i18n";

export const TutorialStage = createContext("");

const stageGoals: Record<string, [string, string]> = {
  design: ["주문한 문양 수와 옻칠·자개 색을 맞추고 조각을 균형 있게 놓으세요. 주문 문양이 도안 점수 100점 중 55점을 차지해요.", "Match the motif counts, lacquer and shell, and balance the layout. Requested motifs are worth 55 of the 100 design points."],
  cloth: ["목표: 끝에서 끝으로 곧게 끌어 빈틈 없이 덮기. 주름·두꺼운 겹침은 감점, ‘떼기’로 수정해요.", "Drag straight from edge to edge, leaving no bare wood. Wrinkles and thick overlaps lose points; undo to fix them."],
  lacquer: ["목표: ‘고르게 칠한 면적’을 늘리고 ‘흘러내린 곳’은 0%에 가깝게. 비치는 곳만 얇게 덧칠하고, 붓이 마르면 다시 적셔요.", "Grow the evenly coated area and keep drips near 0%. Recoat thin patches lightly; refill a dry brush."],
  dry: ["목표: 건조 내내 습도 70~85%, 온도 20~30℃ 유지. 두 바늘이 함께 범위 안에 있었던 시간으로 평가해요.", "Keep humidity at 70–85% and temperature at 20–30°C throughout drying. Your score depends on time with both in range."],
  cut: ["목표: 줄음질은 금빛 선을 정확히 따라가고 힘이 쌓이면 쉬세요. 파손·선 이탈은 감점. 끊음질은 표시와 칼날을 맞춰요. 기계 가공은 66점이에요.", "Trace the gold line accurately and rest when stress builds. Breaks and stray cuts lose points. For strip cutting, align marks with the blade. Machining gives 66 points."],
  attach: ["목표: 아교가 마르기 전에 점선 중심에 정확히 포개기. 중심에서 멀거나 아교가 마를수록 감점돼요.", "Center each piece on its outline before the glue dries. Offset placement and dry glue reduce the score."],
  iron: ["목표: ‘고르게 다린 면적’을 늘리고 ‘눌은 자국’은 0%에 가깝게. 인두의 ‘잘 붙음’ 표시에서 손을 떼고 덜 다린 곳으로 옮겨요.", "Grow the evenly ironed area and keep scorch marks near 0%. Lift at the bonded indicator and move to a loose patch."],
  peel: ["목표: 먼저 물을 적신 뒤 속도계를 낮게 유지하며 떼세요. ‘들뜬 자개’ 0개면 100점, 한 번 들뜰 때마다 16점 감점이에요.", "Wet the paper first, then peel with a low speed reading. No lifted shell gives 100 points; each lift costs 16 points."],
  fill: ["목표: ‘메운 면적’을 늘리고 ‘뭉친 곳’은 0%에 가깝게. 덜 메운 곳에 얇게 덧칠하고 이미 메운 곳은 지나치세요.", "Grow the filled area and keep clumps near 0%. Add thin coats to unfilled patches and leave finished areas alone."],
  sand: ["목표: ‘알맞게 갈아낸 면적’을 늘리고 ‘너무 갈아낸 곳’은 0%에 가깝게. 칠이 남은 곳만 문지르고 빛나는 곳은 멈추세요.", "Grow the correctly polished area and keep over-polishing near 0%. Rub covered patches and stop where the shell shines."],
};

export function QualityReading({ score }: { score: number }) {
  const ko = useSave(s => s.lang === "ko");
  return <p data-reading="quality" className="text-sm leading-relaxed text-[var(--brown)]">
    <b>{ko ? "현재 예상 점수" : "Current score"} · {score} / 100</b>
    <span className="ml-2 text-xs">{ko ? "연습 목표 80점" : "Practice target: 80"}</span>
  </p>;
}

export const MASTER: CustomerDef = {
  name: "옻골 스승님",
  title: "나전칠기 명장",
  skin: "#ffe0c4",
  hair: "#e9e4df",
  outfit: "#b8d8c4",
  hat: "none",
  lines: [],
};

const MASTER_PORTRAIT = "/npc/portraits/npc_r01c01.png";

export function MasterTip({ children }: { children: React.ReactNode }) {
  const lang = useSave(s => s.lang);
  return (
    <div className="flex items-start gap-2">
      <Avatar c={MASTER} mood="happy" portrait={MASTER_PORTRAIT} className="master h-12 w-12 shrink-0" />
      <div className="bubble flex-1 text-[15px] leading-snug"><b className="master-name">{t(lang, "master.name")}</b>{children}</div>
    </div>
  );
}

export function WorkProgress({ value, target, color, label }: {
  value: number; target: number; color: string; label: string;
}) {
  const lang = useSave(s => s.lang);
  const stage = useContext(TutorialStage);
  const ready = value >= target;
  return (
    <div>
      <Meter value={value} target={target} color={color} label={<>
        <span>{label}</span>
        <span>{ready
          ? t(lang, "paint.goalReached", { n: Math.floor(value * 100) })
          : t(lang, "paint.toGoal", { n: Math.ceil((target - value) * 100) })}
        </span>
      </>} />
      <div role="status" aria-atomic="true">
        {ready && <p className="mt-2 text-sm leading-relaxed text-[var(--brown)]">
          <b className="master-name">{t(lang, "master.name")}</b>
          {t(lang, "craft.finishWhenReady")} {t(lang, `craft.finishingTip.${stage}`)}
        </p>}
      </div>
    </div>
  );
}

export interface StepProps {
  onDone: (score: number) => void;
}

export function StepHeader({
  title,
  icon,
  children,
  trailing,
}: {
  title: string;
  icon: UiIconId;
  children?: React.ReactNode;
  trailing?: React.ReactNode;
}) {
  const lang = useSave(s => s.lang);
  const stage = useContext(TutorialStage);
  const commission = useUI(s => s.commission);
  const gift = commission?.id === GIFT_ID;
  const firstWork = useSave(s => s.gallery.length === 0);
  const guided = !gift && firstWork;
  const learned = useSave(s => s.learned.includes(stage));
  const goal = stage === "design" && !commission
    ? ["자유 도안은 조각 6개, 서로 다른 문양 3종과 균형 있는 배치가 만점 목표예요.", "Aim for six pieces, three different motifs and a balanced layout for full design marks."]
    : stageGoals[stage];
  return (
    <div className="bench-step-header flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <h2 className="step-title min-w-0 flex-1">
          <UiIcon id={icon} />
          {title}
        </h2>
        {trailing}
      </div>
      {goal && <p className="craft-quality-goal">{goal[lang === "ko" ? 0 : 1]}</p>}
      {children && (guided ? <div className="master-lesson">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/npc/story/master.webp" alt="" />
        <p><b className="master-name">{t(lang, "master.name")}</b>{children}</p>
      </div> : <details open={!gift && !learned && !(["hemp","fretsaw","whetstone","brush","torch"].includes(icon))} className="demo-help">
        <summary>{lang === "ko" ? "조작 도움말" : "How to play"}</summary>
        <MasterTip>{children}</MasterTip>
      </details>)}
    </div>
  );
}
