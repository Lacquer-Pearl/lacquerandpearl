"use client";

import { Btn, SoundToggle } from "@/components/ui";
import { useEffect, useRef } from "react";
import Artwork from "@/components/Artwork";
import { SURVEY_URL } from "@/lib/survey";
import { clientLabel, t } from "@/lib/i18n";
import { useSave, useUI } from "@/lib/store";
import { sfx } from "@/lib/sound";
import { storyDialogue } from "@/lib/storyDialogue";
import { GIFT_ID, VISITOR_ID, storyOrder, type Chapter } from "@/lib/workshopStory";

export default function StoryCommission({ chapter }: { chapter: Exclude<Chapter, "ending"> }) {
  const story = useSave(s => s.story);
  const lang = useSave(s => s.lang);
  const setLine = useSave(s => s.setStoryLine);
  const finishDelivery = useSave(s => s.finishDelivery);
  const progress = useSave(s => s.craftProgress);
  const go = useUI(s => s.go);
  const resume = !story.delivery && progress?.commission?.id === (chapter === "gift" ? GIFT_ID : VISITOR_ID);
  const gallery = useSave(s => s.gallery);
  const claimSurvey = useSave(s => s.claimSurveyReward);
  const surveyClaimed = useSave(s => s.surveyClaimed);
  const played = useRef("");
  useEffect(() => {
    const key = [chapter, !!story.delivery, story.line ?? 0, story.beat ?? 0].join("-");
    if (!resume && !story.line && !story.beat && !(chapter === "gift" && story.delivery) && played.current !== key) sfx.knock();
    played.current = key;
  }, [chapter, story.delivery, story.line, story.beat, resume]);
  if (!story.apprentice) return null;
  const ko = lang === "ko";
  const gift = chapter === "gift";
  const order = storyOrder(story.apprentice, chapter);
  const client = clientLabel(lang, order);
  const title = gift ? (ko ? "첫 선물" : "The first gift") : (ko ? "달밤의 손님" : "The moonlit visitor");
  const dialogue = storyDialogue(chapter, !!story.delivery, lang, client.line, order.reward);
  const groupStart = Math.max(0, dialogue.findIndex(page => page.line === (story.line ?? 0)));
  const groupLength = dialogue.filter(page => page.line === dialogue[groupStart].line).length;
  const index = resume ? dialogue.length - 1 : groupStart + Math.min(Math.max(0, story.beat ?? 0), groupLength - 1);
  const moveTo = (page: number) => {
    const group = dialogue[page].line;
    setLine(group, page - dialogue.findIndex(item => item.line === group));
  };
  const line = dialogue[index];
  const names = {
    friend: client.name, visitor: client.name,
    player: ko ? "나" : "You", thought: ko ? "나 · 속마음" : "Your thoughts",
    narrator: ko ? "공방" : "The workshop",
  };
  const portrait = client.portrait?.replace("/portraits/", "/story/").replace(".png", ".webp");
  const hesitantPortrait = gift && story.delivery ? portrait?.replace(".webp", "-hesitant.webp") : undefined;
  const hesitant = line.shot === "hesitation";
  const prop = line.shot === "work" || line.shot === "moonlight" ? gallery.find(art => art.commissionId === order.id) : undefined;
  const alone = ["bench", "late", "knock", "work", "moonlight", "token", "shell", "survey"].includes(line.shot ?? "");
  const survey = line.shot === "survey";
  const finishStory = () => { finishDelivery(); go("title"); };
  const last = index === dialogue.length - 1;
  let action = ko ? "다음" : "Next";
  if (resume) action = t(lang, "craft.resume");
  else if (last && story.delivery) action = ko ? "다음 장으로" : "Next chapter";
  else if (last) action = gift ? (ko ? "나비문 선물 만들기" : "Make the butterfly gift") : (ko ? "작업대로" : "To the bench");
  else if (!gift && !story.delivery && dialogue[index + 1].shot === "face") action = ko ? "의뢰 받아들이기" : "Accept the commission";
  function advance() {
    if (!last) {
      moveTo(index + 1);
      return;
    }
    if (story.delivery) { finishDelivery(); return; }
    const ui = useUI.getState();
    if (resume) { ui.resumeCraft(); return; }
    ui.startCraft(order);
    ui.setDraft({
      shape: order.shape, lacquer: order.lacquer, pearl: "white", lacquerChosen: gift,
      pieces: [],
    });
  }
  return (
    <section className="screen story-scene" data-chapter={chapter} data-shot={line.shot} data-speaker={line.speaker} aria-label={title}>
      {index === 0 && !story.delivery && !resume && <div className="chapter-card" aria-hidden="true">{ko ? (gift ? "1장" : "2장") : (gift ? "Chapter 1" : "Chapter 2")} · {title}</div>}
      <header className="story-heading">
        <button type="button" data-nav-back onClick={survey ? finishStory : () => go("title")} aria-label={ko ? "공방으로" : "Back to workshop"}>
          ◀
        </button>
        <h1>{title}</h1>
        <SoundToggle />
      </header>
      <div className="story-figure" role="img" aria-label={prop ? (ko ? "내가 만든 함" : "Your finished box") : line.shot === "token" ? (ko ? "붉은 매듭의 왕실 패" : "Red-tasseled royal token") : line.shot === "shell" ? (ko ? "흰 자개패" : "White shell sheet") : client.name} aria-hidden={alone && !prop && line.shot !== "token" && line.shot !== "shell"}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={portrait} alt="" data-visible={!alone && !hesitant} />
        {prop && <div className="story-prop"><Artwork design={prop.design} gloss={prop.gloss} dull={prop.dull} showcase /></div>}
        {line.shot === "shell" && <div className="story-shell" />}
        {line.shot === "token" && <div className="story-token" aria-hidden="true">龍</div>}
        {hesitantPortrait && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={hesitantPortrait} alt="" data-visible={!alone && hesitant} />
        )}
      </div>
      <div className="story-dialogue">
        <div aria-live="polite" aria-atomic="true">
          <h2>{names[line.speaker]}</h2>
          <p key={index}>{line.text}</p>
        </div>
        <div className="story-controls">
          {index > 0 && !resume && !survey && <button type="button" className="story-prev" onClick={() => moveTo(index - 1)}>{ko ? "이전 대사" : "Previous line"}</button>}
          {survey && <><a className="btn" href={SURVEY_URL[lang]} target="_blank" rel="noopener noreferrer" onClick={() => { claimSurvey(); finishStory(); }}>{surveyClaimed ? (ko ? "설문 열기" : "Open survey") : t(lang, "result.surveyCta")}</a>
            <Btn variant="cream" onClick={finishStory}>{ko ? "닫고 공방으로" : "Close and return"}</Btn></>}
          {!survey && <Btn variant="gold" sound={!gift || !story.delivery} onClick={advance}>{action}<span aria-hidden="true"> ›</span></Btn>}
        </div>
      </div>
    </section>
  );
}
