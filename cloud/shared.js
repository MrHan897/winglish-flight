export const bands = {
  "1-2": "초등 1~2학년",
  "3-4": "초등 3~4학년",
  "5-6": "초등 5~6학년",
};
export const levels = { easy: "기초", basic: "기본", challenge: "도전" };
export const icons = {
  airplane: "비행기",
  pilot: "조종사",
  juice: "주스",
  star: "별",
  book: "책",
  window: "창문",
  medal: "메달",
  backpack: "가방",
};
// Every family sentence, by situation. Letters store the key, so never rename one.
const bank = {
  칭찬: {
    parent: {
      great: ["참 잘했어!", "Great job!"],
      proud: ["네가 자랑스러워!", "I'm proud of you!"],
      together: ["같이 해 볼까?", "Let’s try together!"],
      cheer: ["넌 할 수 있어!", "You can do it!"],
      again: ["한 번 더 해 볼까?", "One more time?"],
    },
    child: {
      thanks: ["고마워요!", "Thank you."],
      more: ["또 해 볼래요!", "One more time!"],
      help: ["같이 해 주세요.", "Can you help me?"],
      done: ["해냈어요!", "I did it!"],
    },
  },
  아침: {
    parent: {
      slept: ["잘 잤어?", "Did you sleep well?"],
      goodday: ["좋은 하루 보내!", "Have a good day!"],
    },
    child: {
      morning: ["좋은 아침이에요!", "Good morning!"],
      sleepy: ["아직 졸려요.", "I'm still sleepy."],
      later: ["다녀오겠습니다!", "See you later!"],
    },
  },
  학교: {
    parent: {
      howday: ["오늘 어땠어?", "How was your day?"],
      best: ["뭐가 제일 재미있었어?", "What was the best part?"],
    },
    child: {
      fun: ["재미있었어요!", "It was fun!"],
      okay: ["그냥 그랬어요.", "It was okay."],
      hard: ["조금 힘들었어요.", "It was a little hard."],
    },
  },
  밥: {
    parent: {
      hungry: ["배고파?", "Are you hungry?"],
      dinner: ["저녁 뭐 먹고 싶어?", "What do you want for dinner?"],
    },
    child: {
      imhungry: ["배고파요!", "I'm hungry!"],
      pizza: ["피자 먹고 싶어요.", "I want pizza, please."],
      yummy: ["맛있었어요!", "It was yummy!"],
    },
  },
  "떨어져 있을 때": {
    parent: {
      miss: ["보고 싶어.", "I miss you."],
      soon: ["곧 집에 갈게.", "I'll be home soon."],
    },
    child: {
      misstoo: ["저도 보고 싶어요.", "I miss you, too."],
      when: ["언제 와요?", "When are you coming home?"],
      comesoon: ["빨리 오세요!", "Please come home soon!"],
    },
  },
  숙제: {
    parent: {
      homework: ["숙제 다 했어?", "Did you finish your homework?"],
      needhelp: ["도와줄까?", "Do you need help?"],
    },
    child: {
      alldone: ["다 했어요!", "All done!"],
      working: ["아직 하고 있어요.", "I'm still working on it."],
      helpme: ["도와주세요.", "Help me, please."],
    },
  },
  기분: {
    parent: {
      feel: ["기분이 어때?", "How do you feel?"],
      here: ["괜찮아, 내가 있잖아.", "It's okay. I'm here for you."],
    },
    child: {
      happy: ["기분 좋아요!", "I'm happy!"],
      sad: ["속상해요.", "I'm sad."],
      hug: ["안아 주세요.", "Can I have a hug?"],
    },
  },
  놀이: {
    parent: {
      play: ["같이 놀까?", "Do you want to play?"],
      weekend: ["주말에 뭐 하고 싶어?", "What do you want to do this weekend?"],
    },
    child: {
      letsplay: ["네, 같이 놀아요!", "Yes, let's play!"],
      outside: ["밖에 나가고 싶어요.", "I want to go outside."],
      onemore: ["한 번만 더요!", "One more time, please!"],
    },
  },
  잠: {
    parent: {
      bedtime: ["잘 시간이야.", "It's time for bed."],
      goodnight: ["잘 자, 사랑해.", "Good night. I love you."],
    },
    child: {
      night: ["안녕히 주무세요!", "Good night!"],
      fivemore: ["5분만 더요!", "Five more minutes!"],
      lovetoo: ["저도 사랑해요.", "I love you, too."],
    },
  },
};
const side = (role) => Object.assign({}, ...Object.values(bank).map((s) => s[role]));
export const messages = { parent: side("parent"), child: side("child") };
export const situations = Object.fromEntries(
  Object.entries(bank).map(([name, s]) => [
    name,
    { parent: Object.keys(s.parent), child: Object.keys(s.child) },
  ]),
);
// Short ones, shown first to a child on the basic island.
export const easy = new Set(
  (
    "thanks more help done goodday morning later fun hungry imhungry yummy miss misstoo " +
    "needhelp alldone helpme feel happy sad play letsplay onemore bedtime goodnight night fivemore lovetoo"
  ).split(" "),
);
// Answers that fit a letter from the other side.
export function replies(item, from) {
  if (from === "child") return ["great", "again"];
  return Object.values(situations).find((s) => s.parent.includes(item))?.child || [];
}
export const topics = ["비행기", "축구", "게임", "동물"];
export const moods = {
  new: "처음 학습",
  scheduled: "복습 예정",
  difficult: "아직 어려움",
  settled: "정착",
  recheck: "다시 점검",
};
