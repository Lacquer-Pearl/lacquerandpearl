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
  design: ["주문서에 그려진 문양과 개수를 살피고, 옻칠과 자개를 골라 뚜껑 위에 배치하세요.", "Check the motifs and counts on the order. Choose the lacquer and shell, then arrange the pieces on the lid."],
  cloth: ["나뭇결이 보이는 자리에 다음 삼베를 놓으세요. 주름이 잡히면 마지막 장을 떼고 다시 펼 수 있어요.", "Lay the next strip where the wood grain still shows. If a strip wrinkles, lift the last one and lay it again."],
  lacquer: ["삼베 전체를 얇고 고르게 덮으세요. 결이 비치는 자리에 붓을 옮기세요. 칠이 고인 자리는 건너뛰세요.", "Cover the hemp with a thin, even coat, moving to any weave that still shows. Pass over places where lacquer has pooled."],
  dry: ["습도는 70~85%, 온도는 20~30℃로 맞추세요. 두 계기의 표시 구간이 기준이에요.", "Keep humidity at 70–85% and temperature at 20–30°C. Look for the marked band on each gauge."],
  cut: ["줄음질은 금빛 선을 따라가다 힘이 쌓이면 손을 떼고 쉬세요. 끊음질은 띠의 표시가 칼날에 닿을 때 누르세요.", "Follow the gold line with the saw and lift when the stress builds. With the knife, tap when a mark reaches the blade."],
  attach: ["아교가 촉촉할 때 조각을 옮겨 점선 윤곽에 포개세요.", "While the glue is wet, lay each piece over its dashed outline."],
  iron: ["종이 아래 자개를 누르다가 ‘잘 붙음’이 보이면 인두를 들어 옆자리로 옮기세요.", "Press the shell through the paper. When the bond indicator shows it has set, lift the iron and move to the next spot."],
  peel: ["종이를 적시고 위쪽 가장자리부터 천천히 떼세요. 속도가 표시 구간을 넘으면 자개가 함께 들릴 수 있어요.", "Wet the paper and peel slowly from the top edge. Going past the marked speed can lift the shell with it."],
  fill: ["조각 사이로 틈이 보이면 붓끝으로 옻을 얇게 펴세요. 메워진 곳은 그대로 두세요.", "Brush a little lacquer into gaps between pieces. Leave filled gaps alone."],
  sand: ["칠 아래 자개가 비칠 때까지 살살 문지르세요. 빛이 돌아온 곳에서 숫돌을 들고 다음 자리로 옮기세요.", "Rub gently until the shell shows through the lacquer. When it catches the light, lift the stone and move on."],
};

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

    </div>
  );
}

export function FinishAdvice({ started, ready }: { started: boolean; ready: boolean }) {
  const lang = useSave(s => s.lang);
  const stage = useContext(TutorialStage);
  const gift = useUI(s => s.commission?.id === GIFT_ID);
  if (!ready && !(gift && started)) return null;
  return <div role="status"><MasterTip>{ready && t(lang, "craft.finishWhenReady")} {t(lang, `craft.finishingTip.${stage}`)}</MasterTip></div>;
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
    ? ["마음에 드는 문양을 하나 놓고, 뚜껑에 남은 여백을 보며 다음 조각의 자리를 정하세요.", "Place a motif you like, then look at the space around it to decide where the next piece belongs."]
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
