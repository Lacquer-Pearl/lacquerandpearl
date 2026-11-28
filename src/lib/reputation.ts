export const WORKSHOP_LEVELS = [
  { rep: 0, title: "견습 장인" },
  { rep: 60, title: "공방 장인" },
  { rep: 180, title: "솜씨 좋은 장인" },
  { rep: 400, title: "이름난 명장" },
  { rep: 800, title: "국가무형유산 장인" },
];

export function workshopTitle(rep: number) {
  let t = WORKSHOP_LEVELS[0].title;
  for (const l of WORKSHOP_LEVELS) if (rep >= l.rep) t = l.title;
  return t;
}

/** 현재 칭호 구간 안에서의 진행. 기준값은 WORKSHOP_LEVELS만 사용한다. */
export function rankProgress(rep: number) {
  let index = 0;
  for (let i = 0; i < WORKSHOP_LEVELS.length; i++) {
    if (rep >= WORKSHOP_LEVELS[i].rep) index = i;
  }
  const current = WORKSHOP_LEVELS[index];
  const next = WORKSHOP_LEVELS[index + 1];
  if (!next) return { index, current, next: undefined, remaining: 0, ratio: 1, maxed: true as const };
  const span = next.rep - current.rep;
  return {
    index,
    current,
    next,
    remaining: next.rep - rep,
    ratio: span <= 0 ? 1 : (rep - current.rep) / span,
    maxed: false as const,
  };
}

/** Divide each title into five levels. The final title keeps the preceding level spacing. */
export function reputationLevel(rep: number) {
  const { current, next, index } = rankProgress(rep);
  const span = next ? next.rep - current.rep : current.rep - WORKSHOP_LEVELS[index - 1].rep;
  const interval = span / 5;
  const level = Math.min(5, 1 + Math.floor(Math.max(0, rep - current.rep) / interval));
  const start = current.rep + (level - 1) * interval;
  const maxed = !next && level === 5;
  return { level, target: start + interval, ratio: maxed ? 1 : (rep - start) / interval, maxed };
}
