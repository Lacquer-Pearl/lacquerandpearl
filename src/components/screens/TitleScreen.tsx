"use client";

import Image from "next/image";
import { useState } from "react";
import WorkshopIntro from "@/components/WorkshopIntro";
import { reputationLevel } from "@/lib/data";
import ReputationModal from "@/components/ReputationModal";
import UiIcon from "@/components/UiIcon";
import { Btn, Coin, Modal, SoundToggle } from "@/components/ui";
import { MasterTip } from "@/components/craft/common";
import { rankTitle, stepName, t, tNode, type Locale } from "@/lib/i18n";
import type { StepId } from "@/lib/game";
import { beginDevCraft, loadDevProgress } from "@/lib/devCraft";
import { sfx } from "@/lib/sound";
import { useSave, useUI } from "@/lib/store";

const CRAFT_STEPS: ("design" | StepId)[] = [
  "design",
  "cloth",
  "lacquer",
  "dry",
  "cut",
  "attach",
  "iron",
  "peel",
  "fill",
  "sand",
];

function TitleMenuBtn({
  children,
  size = "lg",
  onClick,
  className = "",
}: {
  children: React.ReactNode;
  size?: "lg" | "md";
  onClick?: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      className={`title-menu-btn title-menu-btn-${size} ${className}`}
      onClick={() => {
        sfx.click();
        onClick?.();
      }}
    >
      <span className="title-menu-btn-label">{children}</span>
    </button>
  );
}

export default function TitleScreen() {
  const go = useUI((s) => s.go);
  const startCraft = useUI((s) => s.startCraft);
  const resumeCraft = useUI((s) => s.resumeCraft);
  const money = useSave((s) => s.money);
  const rep = useSave((s) => s.reputation);
  const galleryCount = useSave((s) => s.gallery.length);
  const craftProgress = useSave((s) => s.craftProgress);

  const setTutorialSeen = useSave((s) => s.setTutorialSeen);
  const resetSave = useSave((s) => s.resetSave);
  const lang = useSave((s) => s.lang);
  const setLang = useSave((s) => s.setLang);
  const [settings, setSettings] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [replayIntro, setReplayIntro] = useState(false);
  const [repOpen, setRepOpen] = useState(false);

  const story = useSave(s => s.story);
  const introSeen = useSave(s => s.learned.includes("workshop-intro"));
  const learn = useSave(s => s.learn);
  const level = reputationLevel(rep);
  const choose = useSave(s => s.chooseApprentice);
  const [selection, setSelection] = useState<"woman" | "man" | null>(null);
  const [makerName, setMakerName] = useState("");
  const canResume = !!craftProgress && craftProgress.stepIdx >= 1;

  const signSrc = lang === "en" ? "/images/ui/sign-en.webp" : "/images/ui/sign-ko.webp";
  const signSize = lang === "en" ? { width: 770, height: 346 } : { width: 528, height: 233 };

  if (replayIntro) return <WorkshopIntro lang={lang} replay onFinish={() => setReplayIntro(false)} />;
  if (!story.apprentice && !introSeen) return <WorkshopIntro lang={lang} onFinish={() => learn("workshop-intro")} />;

  if (!story.apprentice) return (
    <div className="screen apprentice-screen">
      <div className="apprentice-language" role="group" aria-label="한국어 / English">
        {(["ko", "en"] as const).map(code => <button key={code} aria-pressed={lang === code}
          onClick={() => setLang(code)}>{code === "ko" ? "한국어" : "English"}</button>)}
      </div>
      {!selection ? <section className="apprentice-perspective">
        <h1>{lang === "ko" ? "누구의 시점으로 이야기를 시작할까요?" : "Whose perspective will you play from?"}</h1>
        <div className="apprentice-options">
          <Btn variant="cream" onClick={() => setSelection("woman")}>{lang === "ko" ? "여성 장인" : "Woman"}</Btn>
          <Btn variant="cream" onClick={() => setSelection("man")}>{lang === "ko" ? "남성 장인" : "Man"}</Btn>
        </div>
      </section> : <>
        <Image src="/npc/story/master.webp" width={879} height={1000} alt="" className="apprentice-master" priority />
        <form className="apprentice-panel" onSubmit={event => {
          event.preventDefault();
          sfx.click();
          choose(selection, makerName);
          setSelection(null);
          setMakerName("");
          go("board");
        }}>
          <h1 tabIndex={-1} ref={node => { if (node && document.activeElement === document.body) node.focus(); }}>{t(lang, "master.name")}</h1>
          <p>{lang === "ko" ? "네 작업대에 앉은 모습을 보니 어엿한 장인이구나." : "Look at you with a workbench of your own."}<br />
            {lang === "ko" ? "네 이름으로 내놓을 첫 작품인데, 어떤 이름을 남길 테냐?" : "Your first piece will bear your signature. What name will you use?"}</p>
          <label className="apprentice-signature">{lang === "ko" ? "작가명 (선택)" : "Artist name (optional)"}
            <input value={makerName} onChange={event => setMakerName(event.target.value)} maxLength={24}
              placeholder={lang === "ko" ? "작품에 남길 이름" : "Name on your work"} />
          </label>
          <Btn type="submit" sound={false} variant="cream">{lang === "ko" ? "자리에 앉기" : "Take your seat"}</Btn>
        </form>
      </>}
    </div>
  );

  const openRep = () => {
    sfx.click();
    setRepOpen(true);
  };

  const statsChips = (className: string) => (
    <div className={className}>
      <button type="button" className="chip" aria-haspopup="dialog" onClick={openRep}>
        <span className="rank-summary"><span><UiIcon id="medal" className="ui-icon-sm" /> {rankTitle(lang, rep)} · Lv.{level.level}</span><progress aria-label={lang === "ko" ? "명성" : "Reputation"} max={1} value={level.ratio} /></span>
      </button>
      <span className="chip">
        <Coin /> {money.toLocaleString()}
      </span>
      <span className="chip">
        <UiIcon id="star" className="ui-icon-sm" /> {rep}
      </span>
    </div>
  );

  return (
    <div className="screen title-screen">
      <div className="title-topbar">
        {statsChips("title-stats flex gap-2")}
        <div className="title-sound">
          <SoundToggle />
        </div>
      </div>
      <div className="title-main flex flex-1 flex-col items-center justify-center gap-5 px-5 pb-8">
        <div className="demo-hero w-full"><div className="demo-hero-sign">
          <Image
            key={signSrc}
            src={signSrc}
            alt={lang === "en" ? "Lacquer & Pearl — Master the Korean Traditional Craft" : "나전공방 — Master the Korean Traditional Craft"}
            width={signSize.width}
            height={signSize.height}
            priority
            className="h-auto w-full"
          />
        </div>
        </div>
        {statsChips("title-stats-mobile flex gap-2")}
        <div className="grid w-full max-w-[360px] grid-cols-1 gap-3">
          {canResume && craftProgress && (
            <div className="flex flex-col gap-1">
              <TitleMenuBtn size="lg" className="title-menu-btn-resume" onClick={() => resumeCraft()}>
                <UiIcon id="hanji" />
                {t(lang, "craft.resume")}
              </TitleMenuBtn>
              <div className="text-center text-xs text-white/85 drop-shadow">
                {t(lang, "craft.resumeStep", {
                  step: stepName(lang, CRAFT_STEPS[Math.min(craftProgress.stepIdx, CRAFT_STEPS.length - 1)]),
                })}
              </div>
            </div>
          )}
          <TitleMenuBtn size="lg" className="title-menu-btn-primary" onClick={() => go("board")}>
            <UiIcon id="scroll" />
            {story.chapter === "ending" ? t(lang, "board.title")
              : story.chapter === "gift" ? (lang === "ko" ? "이야기 1장 · 첫 선물" : "Chapter 1 · The first gift")
              : (lang === "ko" ? "이야기 2장 · 달밤의 손님" : "Chapter 2 · The moonlit visitor")}
          </TitleMenuBtn>
          <TitleMenuBtn size="lg" onClick={() => startCraft(undefined)}>
            <UiIcon id="brush" />
            {t(lang, "title.freeDesign")}
          </TitleMenuBtn>
          {process.env.NODE_ENV === "development" && (
            <TitleMenuBtn size="md" onClick={() => beginDevCraft()}>
              <UiIcon id="pencil" />
              {loadDevProgress()
                ? lang === "en"
                  ? "Resume stage test"
                  : "단계 시험 이어하기"
                : lang === "en"
                  ? "Stage test"
                  : "단계 시험"}
            </TitleMenuBtn>
          )}
          <div className="grid grid-cols-2 gap-3">
            <TitleMenuBtn size="md" onClick={() => go("gallery")}>
              <UiIcon id="cabinet" />
              {t(lang, "title.workshop")} {galleryCount > 0 && <small>({galleryCount})</small>}
            </TitleMenuBtn>
            <TitleMenuBtn size="md" onClick={() => go("shop")}>
              <UiIcon id="market" />
              {t(lang, "title.shop")}
            </TitleMenuBtn>
          </div>
          <TitleMenuBtn size="md" className="title-menu-btn-settings" onClick={() => setSettings(true)}>
            <UiIcon id="gear" />
            {t(lang, "title.settings")}
          </TitleMenuBtn>
        </div>
      </div>

      {repOpen && <ReputationModal lang={lang} rep={rep} onClose={() => setRepOpen(false)} />}

      {settings && (
        <Modal
          onClose={() => {
            setTutorialSeen();
            setSettings(false);
          }}
        >
          <div className="flex flex-col gap-3">
            <h2 className="step-title text-center">{t(lang, "title.welcome")}</h2>
            <MasterTip>
              {tNode(lang, "title.masterTip", {
                craft: <b>{t(lang, "title.craftName")}</b>,
              })}
            </MasterTip>
            <Btn variant="cream" onClick={() => setReplayIntro(true)}>{lang === "ko" ? "인트로 다시 보기" : "Replay intro"}</Btn>
            <ol className="flex flex-col gap-1.5 rounded-2xl bg-[#f8f2e8] p-3 text-[15px] text-[var(--brown)]">
              <li>
                {tNode(lang, "title.help1", {
                  b: <b>{t(lang, "title.help1b")}</b>,
                })}
              </li>
              <li>{t(lang, "title.help2")}</li>
              <li>{t(lang, "title.help3")}</li>
              <li>{t(lang, "title.help4")}</li>
            </ol>

            {settings && (
              <div className="rounded-2xl bg-[#f8f2e8] p-3">
                <div className="mb-2 text-sm font-semibold text-[var(--brown)]">{t(lang, "lang.label")}</div>
                <div className="grid grid-cols-2 gap-2">
                  {(["ko", "en"] as Locale[]).map((code) => (
                    <button
                      key={code}
                      type="button"
                      className={`rounded-2xl border-2 px-3 py-2 text-sm ${
                        lang === code
                          ? "border-[var(--pink)] bg-[#ffe8e4] text-[var(--brown)]"
                          : "border-[var(--line-deep)] bg-[#fffdf8] text-[var(--brown)]"
                      }`}
                      onClick={() => setLang(code)}
                    >
                      {t(lang, `lang.${code}`)}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <Btn
              variant="pink"
              size="lg"
              onClick={() => {
                setTutorialSeen();
                setSettings(false);
              }}
            >
              {t(lang, "common.start")}
            </Btn>
            {settings && (
              <button className="text-sm text-[var(--red)] underline" onClick={() => setConfirmReset(true)}>
                {t(lang, "common.reset")}
              </button>
            )}
          </div>
        </Modal>
      )}
      {confirmReset && (
        <Modal onClose={() => setConfirmReset(false)}>
          <div className="flex flex-col gap-3 text-center text-[var(--brown)]">
            <p className="text-lg">
              {t(lang, "title.resetAsk")}
              <br />
              <small>{t(lang, "title.resetWarn")}</small>
            </p>
            <div className="grid grid-cols-2 gap-2">
              <Btn variant="cream" onClick={() => setConfirmReset(false)}>
                {t(lang, "common.cancel")}
              </Btn>
              <Btn
                variant="pink"
                onClick={() => {
                  resetSave();
                  setConfirmReset(false);
                  setSettings(false);
                }}
              >
                {t(lang, "common.reset")}
              </Btn>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
