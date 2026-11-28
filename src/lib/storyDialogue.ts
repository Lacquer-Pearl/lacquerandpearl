import type { Locale } from "./i18n";
import type { Chapter } from "./workshopStory";

export interface StoryLine {
  // The original dialogue index is also used by saves made before the dialogue was split.
  line: number;
  speaker: "friend" | "visitor" | "player" | "thought" | "narrator";
  text: string;
  shot?: "close" | "hesitation" | "bench" | "late" | "knock" | "shell" | "work" | "moonlight" | "face" | "token" | "survey";
}

export function storyDialogue(
  chapter: Exclude<Chapter, "ending">, delivery: boolean, lang: Locale, request: string, reward: number,
): StoryLine[] {
  const say = (line: number, speaker: StoryLine["speaker"], ko: string, en: string, shot?: StoryLine["shot"]): StoryLine =>
    ({ line, speaker, text: lang === "ko" ? ko : en, shot });

  if (chapter === "gift" && !delivery) return [
    say(0, "narrator", "똑, 똑.", "Knock, knock.", "knock"),
    say(0, "friend", "나야. 문이 열려 있길래. 이젠 네가 이 작업대에 앉는구나.", "It’s me. Your door was open. So this is your workbench now."),
    say(1, "friend", "기억나? 여름이면 뒤뜰에 흰나비가 가득했잖아.\n난 아직도 나비무늬가 제일 좋아.", "Remember the white butterflies in our yard every summer?\nThey’re still my favorite."),
    say(2, "player", "기억하지.", "Of course I remember."),
    say(2, "thought", "그 여름, 나비가 그 애 소매에 앉았다. 날아갈까 봐 둘 다 숨을 죽였지.", "That summer a butterfly landed on my friend’s sleeve. Neither of us dared breathe.", "bench"),
    say(2, "player", "해 질 무렵에 다시 들를래? 그때 꼭 해 주고 싶은 말이 있어.", "Come back at dusk? There’s something I’d like to tell you."),
    say(3, "narrator", "발소리가 멀어지자 흰 자개 한 장을 꺼낸다.", "When the footsteps fade, I take out a sheet of white shell.", "shell"),
    say(3, "thought", "작은 흑칠함 위에, 그 애가 좋아하던 여름 나비를 앉혀 보자.", "On a little black lacquer box, I’ll set a butterfly from that summer.", "shell"),
  ];
  if (chapter === "gift") return [
    say(0, "player", "자, 이제 눈 떠도 돼. 네 거야.", "All right. Open your eyes. It’s yours."),
    say(1, "friend", "우리 뒤뜰에 오던 흰나비잖아! 이것 봐, 날개 끝에 빛이 앉았어.", "It’s the white butterfly from our yard! Look at the light on its wing.", "close"),
    say(1, "friend", "얼른 이쪽에서 봐 봐.", "Come see it from here.", "close"),
    say(2, "narrator", "친구가 내 소매를 당긴다. 어깨를 맞대고 들여다보니 검은 뚜껑에 웃는 얼굴이 둘이다.", "My friend tugs my sleeve. We lean in together. Two grinning faces look back from the black lid.", "work"),
    say(3, "player", "이거 만드는 내내 네가 그렇게 웃어 주면 좋겠다고 생각했어.", "All the while I was making it, I kept hoping to see you smile like that.", "work"),
    say(3, "player", "나 있잖아… 너를 좋아해.", "There’s something else… I’ve fallen for you."),
    say(4, "narrator", "내 소매를 쥐고 있던 손이 풀린다.", "The fingers at my sleeve loosen.", "hesitation"),
    say(4, "narrator", "친구는 함을 꼭 안고 나비만 내려다본다. 한참 동안.", "My friend holds the box close and looks down at the butterfly for a long time.", "hesitation"),
    say(5, "friend", "…고마워. 나한텐 네가 제일 좋은 친구야.", "…Thank you. You’re my dearest friend.", "hesitation"),
    say(5, "friend", "근데 네가 말한 그런 마음은 아니야. 미안해.", "I wish I could tell you I felt the same way. I’m sorry.", "hesitation"),
    say(6, "player", "아… 응. 그래도 함은 가져가. 처음부터 네 거였어.", "Oh. Right. Take the box, though. It was always yours.", "hesitation"),
    say(7, "friend", "응. 나 이거 오래오래 쓸게. …내일도 여기 와도 돼?", "I will. I’m going to keep it for a long time. …May I come by tomorrow?", "hesitation"),
    say(8, "narrator", "겨우 고개를 끄덕여 배웅한다. 문이 닫힌 뒤에도 아까 그 애가 잡았던 소맷자락만 매만진다.", "I manage a nod. After the door closes, I smooth the crease where my friend held my sleeve.", "bench"),
    say(9, "thought", "그냥 예뻐서 웃은 거였구나. 나는 잠깐, 너도 나랑 같은 마음인 줄 알았어.", "You smiled because you loved the butterfly. For a moment I thought you might love me too.", "bench"),
    say(10, "narrator", "작업대의 자개 부스러기를 하나씩 쓸어 담는다. 어느새 창살 그림자가 빈 의자까지 길게 뻗었다.", "I gather the slivers of shell one by one. The window lattice casts a long shadow over the empty chair.", "late"),
    say(11, "thought", "등잔 심지를 조금만 더 돋워 두자.", "I’ll turn up the wick a little.", "late"),
  ];
  if (!delivery) return [
    say(0, "narrator", "똑, 똑. 이 늦은 시각에 누구지?", "Knock, knock. Who could be calling at this hour?", "knock"),
    say(0, "visitor", "늦은 시각에 실례하오.", "Forgive the late hour."),
    say(0, "visitor", "해 질 녘 이 문간에서 흰나비 한 마리를 보았소.", "At dusk I saw a white butterfly in this doorway."),
    say(0, "visitor", "누군가 소중히 안고 가던 함 위에서 말이오.", "It rested on a box someone was holding very close."),
    say(1, "narrator", "손님은 이름을 대는 대신 검은 함 뚜껑 위에 손끝으로 둥근 선을 그린다.", "Instead of giving a name, the visitor traces a curve on the black lid."),
    say(2, "visitor", request, request),
    say(3, "visitor", `삯은 ${reward}닢으로 하겠소. 다 되거든 달이 뜬 뒤에 보여 주시오.`, `I offer ${reward} coins. When it’s ready, show it to me after moonrise.`),
    say(3, "thought", `…${reward}닢이나? 이만한 삯이면 한동안 재료 걱정은 덜겠지.`, `…${reward} coins? That would pay for materials for a while.`),
    say(3, "player", "…알겠습니다. 제가 만들어 보겠습니다.", "…Very well. I’ll make it.", "face"),
  ];
  return [
    say(0, "narrator", "똑, 똑.", "Knock, knock.", "knock"),
    say(0, "visitor", "문을 조금만 열어 주시오.", "Open the door a little."),
    say(0, "narrator", "문틈으로 비친 달빛이 함 위에 내려앉는다.", "Moonlight spills through the door onto the box.", "moonlight"),
    say(0, "visitor", "그대는 참 아름다운 작품을 만드는군요.", "You make such beautiful things.", "moonlight"),
    say(1, "visitor", "다음에는 그대 이름으로 만든 작품을 보고 싶소. …다시 만나기는 어렵겠지만.", "Next time, let me see a piece that bears your name. …Though it may be hard for us to meet again.", "face"),
    say(1, "narrator", "손님이 문밖으로 물러난다. 발소리가 밤길에 잦아든다.", "The visitor steps outside. Their footsteps fade into the night.", "late"),
    say(2, "narrator", "손님이 서 있던 자리에 붉은 매듭의 패가 남았다.", "A red-tasseled token lies where the visitor stood.", "token"),
    say(2, "player", "이건…", "This is…", "token"),
    say(2, "thought", "왕실의 물건이다.", "It belongs to the royal household.", "token"),
    say(2, "thought", "다시 만날 수 있을까?", "Will we meet again?", "late"),
    say(2, "narrator", "첫 선물부터 달밤의 의뢰까지, 공방에서 보낸 시간은 어땠나요?", "From the first gift to the moonlit commission, how was your time in the workshop?", "survey"),
  ];
}
