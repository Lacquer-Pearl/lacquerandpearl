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
    say(2, "thought", "작업대 서랍엔 아직도 삐뚤빼뚤한 나비 그림이 있다. 내가 공방을 열면 첫 손님이 되겠다며 그 애가 그려 준 주문서다.", "In my drawer is a crooked little butterfly. My friend drew it years ago and called it my very first order.", "bench"),
    say(2, "player", "네가 맡긴 첫 주문, 오늘 찾아갈래? 해 질 녘이면 돼.", "Think you could pick up that first order today? Come by at dusk."),
    say(3, "narrator", "발소리가 멀어지자 흰 자개 한 장을 꺼낸다.", "When the footsteps fade, I take out a sheet of white shell.", "shell"),
    say(3, "thought", "저 삐뚠 날개까지 그대로 옮겨야지. 이걸 보여 줄 날을 얼마나 기다렸던가.", "I’ll keep that crooked wing. I’ve waited a long time to show my friend what I could make of it.", "shell"),
  ];
  if (chapter === "gift") return [
    say(0, "player", "자, 이제 눈 떠도 돼. 네 거야.", "All right. Open your eyes. It’s yours."),
    say(1, "friend", "한쪽 날개가 작네. 잠깐, 이거 내가 그린 거야? 그 종이를 아직 갖고 있었어?", "One wing is smaller. Wait, that’s my drawing! You kept that scrap of paper?", "close"),
    say(1, "friend", "그땐 네가 이렇게 진짜로 만들 줄 몰랐어. 이쪽에서 봐 봐.", "I never imagined I’d get to hold it one day. Come see it from here.", "close"),
    say(2, "narrator", "친구가 내 소매를 당긴다. 어깨를 맞대고 들여다보니 검은 뚜껑에 웃는 얼굴이 둘이다.", "My friend tugs my sleeve. We lean in together. Two grinning faces look back from the black lid.", "work"),
    say(3, "player", "공방 자리를 얻던 날에도 너한테 먼저 달려갔잖아. 좋은 일이 생기면 늘 네 얼굴부터 떠올라.", "When I got the key to this place, I ran straight to you. You’re always the first person I want to tell.", "work"),
    say(3, "player", "다음 장날엔 나랑 둘이 걸을래? 이번엔 내가 마음에 둔 사람하고 걷고 싶어서.", "Would you walk with me on market day? This time I’d like to ask you as someone I’m sweet on."),
    say(4, "narrator", "내 소매를 쥐고 있던 손이 풀린다.", "The fingers at my sleeve loosen.", "hesitation"),
    say(4, "narrator", "친구가 나비 날개를 한 번 쓸어 보고는 눈을 맞춘다.", "My friend traces the butterfly’s wing once, then looks me in the eye.", "hesitation"),
    say(5, "friend", "장날에 너랑 걷는 건 좋아. 그런데 나는 지금처럼 친구로 걷고 싶어.", "I love our market walks. I’d like to keep going as friends.", "hesitation"),
    say(5, "friend", "괜히 말을 돌리면 네가 더 섭섭할 것 같아서.", "I thought you’d rather hear that from me than have me dodge the question.", "hesitation"),
    say(6, "player", "그렇구나. 말해 줘서 고마워. 자, 첫 손님. 뚜껑도 한 번 열어 봐.", "All right. Thank you for telling me. Now, my very first customer, try the lid.", "hesitation"),
    say(7, "friend", "꼭 맞네. 집에 가면 네가 보낸 편지부터 넣어야겠다.", "A perfect fit. I know what goes inside first. Those letters you sent me.", "hesitation"),
    say(8, "narrator", "문밖까지 배웅한다. 친구가 함을 두 팔로 안고 골목을 돌아간다.", "I walk my friend to the door. The box stays tucked in both arms all the way down the lane.", "bench"),
    say(9, "thought", "조금 쓰리다. 그래도 그 애가 제 그림을 단번에 알아본 순간은 오래 기억하고 싶다.", "It stings a little. Still, I want to remember the instant my friend recognized that drawing.", "bench"),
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
