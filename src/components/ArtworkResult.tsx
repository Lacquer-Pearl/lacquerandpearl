"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Artwork from "@/components/Artwork";
import ArtworkExport from "@/components/ArtworkExport";
import Avatar from "@/components/Avatar";
import { MasterTip } from "@/components/craft/common";
import { Btn, Coin, Meter } from "@/components/ui";
import { reputationLevel } from "@/lib/data";
import { GRADE_INFO, reputationGain, topMotif, type Artwork as Piece, type StepId } from "@/lib/game";
import { artworkTitle, clientLabel, gradeLabel, rankTitle, reactionText, stepName, t, type Locale } from "@/lib/i18n";
import { useSave, useUI } from "@/lib/store";
import { SURVEY_URL } from "@/lib/survey";
import { ACHIEVEMENTS, GIFT_ID, VISITOR_ID } from "@/lib/workshopStory";
import { sfx } from "@/lib/sound";

const craftAdvice: Record<StepId, [string, string]> = {
  cloth: ["삼베를 펼칠 때 천의 긴 변을 백골에 나란히 놓고 가장자리에 빈틈이 있는지 살펴보렴.", "line up the long edges of the hemp and look for bare wood."],
  lacquer: ["옻칠할 때 삼베가 비치는 곳을 찾아 얇게 한 번 더 칠해 보렴.", "give the spots where the cloth shows through another thin coat of lacquer."],
  dry: ["옻을 말릴 때 계기 바늘이 적정 구간을 벗어나기 전에 온습도를 조금씩 조절해 보렴.", "adjust the temperature and humidity before the cabinet drifts out of range."],
  cut: ["자개를 자를 때 급한 모퉁이에서 잠깐 멈춰 날의 방향부터 잡아 보렴.", "pause at tight corners and line up the blade before cutting further."],
  attach: ["자개를 붙일 때 조각의 끝을 도안의 윤곽에 먼저 맞춰 보렴.", "match the tips of the shell to the outline before setting the piece down."],
  iron: ["인두를 한곳에 눌렀다가 자개가 붙으면 들어서 옆 조각으로 옮겨 보렴.", "hold the iron still until the shell bonds, then lift it before moving."],
  peel: ["종이를 뗄 때 속도계를 보며 종이 끝을 일정한 속도로 당겨 보렴.", "watch the speed gauge and peel the paper at a steady pace."],
  fill: ["메움칠할 때 조각 사이에 빈 홈이 남았는지 살펴보렴.", "look for unfilled grooves between the pieces as you apply the fill coat."],
  sand: ["갈아낼 때 빗금이 남은 곳부터 짧게 문지르고 자개빛이 드러나면 손을 떼 보렴.", "polish the hatched patches in short strokes and stop when the shell shines."],
};
const praise = {
  S: ["눈길이 오래 머무는 작품이구나.", "This is a piece to linger over."],
  A: ["손끝이 야무지구나. 마감에도 정성이 보여.", "A sure hand. The care shows in the finish."],
  B: ["빛에 비춰 보니 네가 살리고 싶었던 무늬가 보이는구나.", "Turn it in the light and the pattern you had in mind comes through."],
  C: ["자개 한 조각씩 끝까지 자리를 잡아 주었구나.", "You saw each little piece of shell through to the end."],
  D: ["마지막까지 네 손으로 한 점을 완성했구나.", "You took this piece all the way to its finish."],
};

function Reward({ art, lang, archive }: { art: Piece; lang: Locale; archive: boolean }) {
  const palaceLetter = useSave(s => s.story.chapter === "ending") && !archive && art.commissionId !== GIFT_ID && art.commissionId !== VISITOR_ID;
  const gain = reputationGain(art.grade, !!art.commissionId) + (art.achievements ?? []).reduce((n,id) => n + ACHIEVEMENTS[id].rep, 0);
  const after = art.reputationAfter;
  const before = Math.max(0, (after ?? 0) - gain);
  const [shown, setShown] = useState(before);
  useEffect(() => {
    if (after === undefined) return;
    const start = performance.now();
    const duration = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 900;
    let frame: number;
    const tick = (now: number) => {
      const progress = duration ? Math.min(1, (now - start) / duration) : 1;
      setShown(Math.round(before + (after - before) * progress));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [after, before]);
  const level = reputationLevel(shown);
  return <section className="panel result-stack">
    <h2>{lang === "ko" ? "보상" : "Rewards"}</h2>
    {!art.commissionId && <p><b>{t(lang, "result.appraise")}</b> <Coin /> {art.value}</p>}
    {art.commissionId && art.earned > 0 && <p><Coin /> +{art.earned}</p>}
    {art.achievements?.map(id => <p key={id}>{lang === "ko" ? "도전과제 달성" : "Achievement unlocked"} · {ACHIEVEMENTS[id][lang]} · <Coin /> +{ACHIEVEMENTS[id].coins}</p>)}
    <p>{t(lang,"result.repGain")} <b>+{gain}</b></p>
    {after !== undefined && <><span>{rankTitle(lang, shown)} · Lv.{level.level} · {shown}</span>
      <Meter value={level.ratio} color="#98652f" /></>}
    {palaceLetter && <div className="demo-epilogue">
      <h3>{lang === "ko" ? "왕실에서 온 서신" : "A letter from the palace"}</h3>
      <p>{lang === "ko" ? "문틈으로 봉인된 서신 한 통이 들어온다. “다음 달 궁에 들일 나전함을 맡아 주시겠습니까?”" : "A sealed letter rests on your bench. “Would you make a lacquer box for the palace?”"}</p>
    </div>}
    {!archive && <Survey lang={lang} />}
  </section>;
}

function Survey({ lang }: { lang: Locale }) {
  const claimed = useSave(s => s.surveyClaimed);
  const claim = useSave(s => s.claimSurveyReward);
  const [thanks, setThanks] = useState(false);
  return <><a className="btn btn-cream" href={SURVEY_URL[lang]} target="_blank" rel="noopener noreferrer"
    onClick={() => { if (claim()) { sfx.coin(); setThanks(true); } }}>
    {claimed ? (lang === "ko" ? "설문 다시 열기" : "Reopen survey") : t(lang, "result.surveyCta")}</a>
    {thanks && <small role="status">{t(lang, "result.surveyThanks", { n: 100 })}</small>}</>;
}

export default function ArtworkResult({ art, archive = false, onCollection }: {
  art: Piece; archive?: boolean; onCollection: () => void;
}) {
  const lang = useSave(s => s.lang);
  const ko = lang === "ko";
  const go = useUI(s => s.go);
  const learned = useSave(s => s.learned.includes("first-appraisal"));
  const learn = useSave(s => s.learn);
  const gift = art.commissionId === GIFT_ID;
  const visitor = art.commissionId === VISITOR_ID;
  const [review, setReview] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [delivered, setDelivered] = useState(false);
  const [tour, setTour] = useState(0);
  const svg = useRef<SVGSVGElement>(null);
  const activeBox = useRef<HTMLDivElement>(null);
  const feedback = useRef<HTMLDivElement>(null);
  const title = artworkTitle(lang, art.design.shape, art.design.lacquer, topMotif(art.design));
  const pts = ko ? "점" : " pts";
  const label = gradeLabel(lang, art.grade);
  const lighting = art.grade === "S" ? "radiant" : art.grade === "A" || art.grade === "B" ? "pearl" : "warm";
  const entries = Object.entries(art.scores) as [StepId, number][];
  const weakest = entries.reduce<[StepId, number] | undefined>((low, e) => !low || e[1] < low[1] ? e : low, undefined);
  const client = clientLabel(lang, art);
  const reaction = useMemo(() => gift ? (ko ? "이 날개, 내가 그린 그대로네." : "That wing is just as I drew it.")
    : visitor ? (ko ? "달빛 아래서도 무늬가 또렷하군요." : "Even in moonlight the pattern is clear.")
    : reactionText(lang, art.grade, !art.commissionId), [lang, ko, art.grade, art.commissionId, gift, visitor]);
  const guide = gift && !archive && !learned && !delivered;
  const guideText = ko ? ["여기서 함을 다시 감상하거나 공방에 걸린 모습을 볼 수 있단다.", "이건 내가 네 작품을 보고 남긴 말이란다. 다음에 손볼 곳도 짚어 두었어.", "주문과 얼마나 닮았는지, 공정마다 어땠는지 볼 수 있단다.", "이제 아래 버튼으로 친구에게 직접 건네 보렴."]
    : ["You can admire the box again or find it in your collection here.", "Here is my note for your next piece.", "These marks show how you matched the order and handled each step.", "Use the button here to give your friend the box."];
  const tip = (n: number) => guide && n === tour && <div className="appraisal-tip" ref={activeBox}>
    <MasterTip>{guideText[n]}</MasterTip>
    {n < 3 && <button type="button" onClick={() => setTour(n + 1)}>{ko ? "다음 안내" : "Next tip"} ›</button>}
  </div>;

  useEffect(() => {
    if (review) return;
    const timer = window.setTimeout(() => sfx.artworkReveal(lighting), 320);
    return () => window.clearTimeout(timer);
  }, [review, lighting]);
  useEffect(() => {
    if (review && tour > 0) activeBox.current?.scrollIntoView({ block: "center" });
  }, [tour, review]);
  useEffect(() => { if (delivered) feedback.current?.focus(); }, [delivered]);
  const switchView = (next: boolean) => {
    setReview(next);
    window.scrollTo({top: 0});
  };

  const artwork = <Artwork svgRef={svg} design={art.design} showcase unveil={!review}
    gloss={art.gloss} dull={art.dull} className="block aspect-square w-full" />;
  const gradeBadge = <span className="appraisal-grade" style={{ backgroundColor: GRADE_INFO[art.grade].color }}>
    <span className="sr-only">{t(lang, "result.gradeLabel")} </span>{art.grade}
  </span>;

  return <div className="screen result-screen">
    {!review ? <section className="result-reveal" data-grade={art.grade} data-reviewing="false">
      <div className="result-artwork" role="img" aria-label={title}>{artwork}</div>
      <h1 className="result-artwork-title"><span className="result-grade"><span className="sr-only">{t(lang, "result.gradeLabel")} </span>{art.grade}</span> {title}</h1>
      <div className="result-actions">
        <button type="button" onClick={() => { sfx.click(); switchView(true); }}>{ko ? "평가 보기" : "View appraisal"}</button>
        <button type="button" onClick={() => { sfx.click(); setExporting(true); }}>{t(lang, "result.save")}</button>
        {archive && <button type="button" onClick={() => { sfx.click(); onCollection(); }}>{t(lang, "result.toWorkshop")}</button>}
      </div>
    </section> : <div className="screen-body">
      <section className="panel result-stack appraisal-piece">
        <div className="display-silk small appraisal-preview" role="img" aria-label={title}>{artwork}</div>
        <h1 className="step-title">{gradeBadge} {title}</h1>
        <div className="flex flex-wrap justify-center gap-2">
          <Btn variant="cream" onClick={() => switchView(false)}>{ko ? "작품 감상" : "Admire piece"}</Btn>
          <Btn variant="gold" onClick={onCollection}>{t(lang, "result.toWorkshop")}</Btn>
        </div>
        {tip(0)}
      </section>
      <section className="panel result-stack"><h2>{ko ? "스승님의 한마디" : "Master’s note"}</h2>
        <MasterTip>{praise[art.grade][ko ? 0 : 1]} {weakest && weakest[1] < 100 && <>{ko ? "다음에는 " : "Next time, "}{craftAdvice[weakest[0]][ko ? 0 : 1]}</>}</MasterTip>
        {tip(1)}
      </section>
      <section className="panel result-stack">
        <div className="score-heading"><h2>{t(lang,"result.total")} · <span className="whitespace-nowrap">{art.total}{pts} {gradeBadge}</span></h2>
          <details><summary aria-label={ko ? "등급 기준" : "Grade thresholds"}>?</summary><p>S ≥90 · A ≥78 · B ≥62 · C ≥45 · D &lt;45<br />
            {t(lang,art.commissionId ? "result.match" : "result.design")} {art.commissionId ? 40 : 25}% · {t(lang,"result.craft")} {art.commissionId ? 60 : 75}%</p></details></div>
        <Meter value={art.designScore/100} label={<>{t(lang, art.commissionId ? "result.match" : "result.design")} · {art.designScore}</>} />
        <Meter value={art.craftScore/100} color="var(--mint-deep)" label={<>{t(lang,"result.craft")} · {art.craftScore}</>} />
        <div className="grid grid-cols-3 gap-1 text-xs">{entries.map(([id, score]) => <span className="mat" key={id}>{stepName(lang,id)} {score}</span>)}</div>
        {tip(2)}
      </section>
      {art.commissionId ? <>
        {!delivered && !archive && <div className="result-stack">
          {tip(3)}
          <Btn variant="gold" className="handover" size="lg" onClick={() => { if (guide) learn("first-appraisal"); setDelivered(true); }}>
            {gift ? (ko ? "친구에게 선물 건네기" : "Give your friend the gift") : (ko ? "의뢰인에게 작품 전달하기" : "Deliver to the client")}</Btn></div>}
        {(delivered || archive) && <div className="result-stack" ref={feedback} tabIndex={-1}>
          <div className="panel flex items-center gap-3"><Avatar c={client.customer} portrait={client.portrait} className={visitor && !archive ? "h-16 w-16 brightness-[.22]" : "h-16 w-16"} />
            <div><b>{client.name}</b><p>{reaction}</p></div></div>
          <Reward art={art} lang={lang} archive={archive} />
          {!archive && (gift || visitor) && <Btn variant="gold" onClick={() => go("board")}>{ko ? "이야기 이어보기" : "Continue the story"}</Btn>}
          {!archive && !gift && !visitor && <Btn variant="gold" onClick={() => go("board")}>{t(lang,"result.next")}</Btn>}
        </div>}
      </> : <><Reward art={art} lang={lang} archive={archive} />
        {!archive && <Btn variant="pink" onClick={() => go("title")}>{t(lang,"result.home")}</Btn>}
      </>}
      {archive ? <Btn variant="cream" onClick={onCollection}>{t(lang,"result.toWorkshop")}</Btn>
        : delivered && <Btn variant="cream" onClick={() => go("title")}>{t(lang,"result.home")}</Btn>}
    </div>}
    {exporting && <ArtworkExport art={art} svg={svg} title={title} subtitle={`${art.grade} ${label} · ${art.total}${pts}`} onClose={() => setExporting(false)} />}
  </div>;
}
