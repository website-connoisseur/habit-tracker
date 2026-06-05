import { useState, useEffect, useRef } from "react";
import { Plus, Check, Trash2, Edit3, Flame, X, ChevronLeft, ChevronRight, TrendingUp, Settings, Pause, Play, GripVertical, BookOpen, AlertCircle } from "lucide-react";
import { auth, db, googleProvider } from './firebase';
import { onAuthStateChanged, signInWithRedirect, getRedirectResult, signOut } from 'firebase/auth';
import { doc, setDoc, onSnapshot } from 'firebase/firestore';

// ============================================================
// ADHD-FRIENDLY HABIT TRACKER
// Aesthetic: warm neo-brutalist — chunky borders, satisfying
// shadows, cream-paper background, ink-black text, vivid accents
// ============================================================

const EMOJI_LIBRARY = [
  "💧","🏃","📚","🧘","💪","🥗","😴","🧠","✍️","🎨",
  "🎸","🌱","🚶","🧹","🦷","💊","☀️","🌙","🍎","🥤",
  "📱","💻","🎯","🏋️","🚴","🏊","🧗","⚽","🎮","🎵",
  "🎬","☕","🍵","🥕","🐕","🐈","💌","🛏️","🪥","🧴",
  "🧃","🥛","🫐","🥦","🍳","🍲","🌻","🪴","🌳","🔥",
  "❤️","🫶","🙏","🌊","🏔️","🚿","🛁","💤","📝","📖",
  "🗣️","👂","👀","🦶","🌅","🌄","💰","📊","🎤","🎧",
  "🪞","🧼","🌿","⚡","🏆","✨"
];

// Frequency model:
//   - "daily" → 7×/week
//   - "weekly" → custom N×/week where N is stored on the habit as `weeklyTarget` (1–6)
const getWeeklyTarget = (habit) => {
  if (habit.frequency === "daily") return 7;
  return Math.min(6, Math.max(1, habit.weeklyTarget || 1));
};
const getFrequencyLabel = (habit) => {
  if (habit.frequency === "daily") return "Every day";
  const t = getWeeklyTarget(habit);
  if (t === 1) return "Once a week";
  return `${t}× a week`;
};

// Firestore rejects undefined values — strip them before any write.
const sanitizeHabit = (h) =>
  Object.fromEntries(Object.entries(h).filter(([, v]) => v !== undefined));

const ACCENT_COLORS = [
  { id: "coral",   bg: "#FF6B5C", soft: "#FFE3DE" },
  { id: "lemon",   bg: "#FFD23F", soft: "#FFF4C2" },
  { id: "mint",    bg: "#6BCB9C", soft: "#D6F2E3" },
  { id: "sky",     bg: "#5BA3E0", soft: "#D4EAF8" },
  { id: "lilac",   bg: "#B084CC", soft: "#EADCF4" },
  { id: "peach",   bg: "#FF9966", soft: "#FFE0CC" },
  { id: "rose",    bg: "#E87EA1", soft: "#F8D8E3" },
  { id: "sage",    bg: "#9BB87A", soft: "#E0EBCF" },
];

// ---------- daily quotes ----------
// Curated quotes from billionaires, athletes, philosophers, artists, and other
// success-driven figures. One rotates in every 24 hours, deterministic per day.
const QUOTES = [
  // — Athletes —
  { text: "I've missed more than 9,000 shots in my career. I've lost almost 300 games. I've failed over and over and over again in my life. And that is why I succeed.", author: "Michael Jordan", role: "NBA legend" },
  { text: "You miss 100% of the shots you don't take.", author: "Wayne Gretzky", role: "Hockey great" },
  { text: "Hard work beats talent when talent doesn't work hard.", author: "Tim Notke", role: "Basketball coach" },
  { text: "Champions keep playing until they get it right.", author: "Billie Jean King", role: "Tennis champion" },
  { text: "The only way to prove you are a good sport is to lose.", author: "Ernie Banks", role: "MLB Hall of Famer" },
  { text: "It's not whether you get knocked down; it's whether you get up.", author: "Vince Lombardi", role: "NFL coach" },
  { text: "If you're afraid to fail, then you're probably going to fail.", author: "Kobe Bryant", role: "NBA legend" },
  { text: "Persistence can change failure into extraordinary achievement.", author: "Matt Biondi", role: "Olympic swimmer" },
  { text: "Don't count the days; make the days count.", author: "Muhammad Ali", role: "Boxing legend" },
  { text: "Excellence is not a singular act but a habit. You are what you repeatedly do.", author: "Shaquille O'Neal", role: "NBA Hall of Famer" },

  // — Billionaires & Founders —
  { text: "The biggest risk is not taking any risk.", author: "Mark Zuckerberg", role: "Founder, Meta" },
  { text: "Your time is limited, so don't waste it living someone else's life.", author: "Steve Jobs", role: "Co-founder, Apple" },
  { text: "I knew that if I failed I wouldn't regret that, but I knew the one thing I might regret is not trying.", author: "Jeff Bezos", role: "Founder, Amazon" },
  { text: "When something is important enough, you do it even if the odds are not in your favor.", author: "Elon Musk", role: "Founder, Tesla & SpaceX" },
  { text: "It's fine to celebrate success but it is more important to heed the lessons of failure.", author: "Bill Gates", role: "Co-founder, Microsoft" },
  { text: "The most important investment you can make is in yourself.", author: "Warren Buffett", role: "CEO, Berkshire Hathaway" },
  { text: "Whether you think you can or you think you can't — you're right.", author: "Henry Ford", role: "Founder, Ford Motor" },
  { text: "Don't be afraid to give up the good to go for the great.", author: "John D. Rockefeller", role: "Industrialist" },
  { text: "If you're not embarrassed by the first version of your product, you've launched too late.", author: "Reid Hoffman", role: "Co-founder, LinkedIn" },
  { text: "Move fast and break things. Unless you are breaking stuff, you are not moving fast enough.", author: "Mark Zuckerberg", role: "Founder, Meta" },
  { text: "You don't learn to walk by following rules. You learn by doing, and by falling over.", author: "Richard Branson", role: "Founder, Virgin Group" },
  { text: "Working hard for something we don't care about is called stress; working hard for something we love is called passion.", author: "Simon Sinek", role: "Author & speaker" },
  { text: "I have not failed. I've just found 10,000 ways that won't work.", author: "Thomas Edison", role: "Inventor" },

  // — Philosophers & Thinkers —
  { text: "We are what we repeatedly do. Excellence, then, is not an act, but a habit.", author: "Aristotle", role: "Philosopher" },
  { text: "He who has a why to live for can bear almost any how.", author: "Friedrich Nietzsche", role: "Philosopher" },
  { text: "The unexamined life is not worth living.", author: "Socrates", role: "Philosopher" },
  { text: "Waste no more time arguing what a good man should be. Be one.", author: "Marcus Aurelius", role: "Roman emperor & Stoic" },
  { text: "Man is not worried by real problems so much as by his imagined anxieties about real problems.", author: "Epictetus", role: "Stoic philosopher" },
  { text: "The journey of a thousand miles begins with one step.", author: "Lao Tzu", role: "Philosopher" },
  { text: "It is not death that a man should fear, but he should fear never beginning to live.", author: "Marcus Aurelius", role: "Roman emperor & Stoic" },
  { text: "The greatest wealth is to live content with little.", author: "Plato", role: "Philosopher" },
  { text: "Knowing yourself is the beginning of all wisdom.", author: "Aristotle", role: "Philosopher" },
  { text: "Difficulties strengthen the mind, as labor does the body.", author: "Seneca", role: "Stoic philosopher" },

  // — Writers, Artists, Scientists —
  { text: "I can accept failure, everyone fails at something. But I can't accept not trying.", author: "Maya Angelou", role: "Poet & memoirist" },
  { text: "Genius is one percent inspiration and ninety-nine percent perspiration.", author: "Thomas Edison", role: "Inventor" },
  { text: "Imagination is more important than knowledge.", author: "Albert Einstein", role: "Physicist" },
  { text: "Life is what happens to you while you're busy making other plans.", author: "John Lennon", role: "Musician" },
  { text: "The only thing standing between you and your goal is the story you keep telling yourself as to why you can't achieve it.", author: "Jordan Belfort", role: "Author" },
  { text: "Success is not final, failure is not fatal: It is the courage to continue that counts.", author: "Winston Churchill", role: "British PM" },
  { text: "Don't watch the clock; do what it does. Keep going.", author: "Sam Levenson", role: "Humorist" },
  { text: "A year from now you may wish you had started today.", author: "Karen Lamb", role: "Author" },
  { text: "Discipline equals freedom.", author: "Jocko Willink", role: "Navy SEAL & author" },
  { text: "You don't have to be great to start, but you have to start to be great.", author: "Zig Ziglar", role: "Author & speaker" },
  { text: "Every action you take is a vote for the type of person you wish to become.", author: "James Clear", role: "Author, Atomic Habits" },

  // — Leaders & Cultural Icons —
  { text: "It always seems impossible until it's done.", author: "Nelson Mandela", role: "Statesman" },
  { text: "The future depends on what you do today.", author: "Mahatma Gandhi", role: "Civil rights leader" },
  { text: "Do the best you can until you know better. Then when you know better, do better.", author: "Maya Angelou", role: "Poet & memoirist" },
  { text: "If you want to lift yourself up, lift up someone else.", author: "Booker T. Washington", role: "Educator" },
  { text: "Don't sit down and wait for the opportunities to come. Get up and make them.", author: "Madam C.J. Walker", role: "First self-made female millionaire" },
  { text: "The best way to predict the future is to create it.", author: "Peter Drucker", role: "Management consultant" },
  { text: "Success is going from failure to failure without losing enthusiasm.", author: "Winston Churchill", role: "British PM" },
  { text: "If you do what you've always done, you'll get what you've always gotten.", author: "Tony Robbins", role: "Coach & author" },
  { text: "What you get by achieving your goals is not as important as what you become by achieving your goals.", author: "Henry David Thoreau", role: "Philosopher & writer" },
  { text: "Action is the foundational key to all success.", author: "Pablo Picasso", role: "Artist" },
  { text: "Whether you think it will work or it won't, you're right.", author: "Henry Ford", role: "Founder, Ford Motor" },
  { text: "Energy and persistence conquer all things.", author: "Benjamin Franklin", role: "Founding Father & polymath" },
  { text: "The man who moves a mountain begins by carrying away small stones.", author: "Confucius", role: "Philosopher" },
  { text: "Fall seven times, stand up eight.", author: "Japanese proverb", role: "Proverb" },
  { text: "What we fear of doing most is usually what we most need to do.", author: "Ralph Waldo Emerson", role: "Essayist" },
];

// Deterministic daily index — same quote shows for the whole day, advances at midnight local time.
function getDailyQuote() {
  const today = new Date();
  // days since epoch in local time
  const dayNumber = Math.floor(
    (today.getTime() - today.getTimezoneOffset() * 60000) / (1000 * 60 * 60 * 24)
  );
  const idx = ((dayNumber % QUOTES.length) + QUOTES.length) % QUOTES.length;
  return QUOTES[idx];
}

// ---------- time of day, themes ----------
const TIME_BUCKETS = [
  { id: "morning",   label: "Morning",   icon: "🌅" },
  { id: "afternoon", label: "Afternoon", icon: "☀️" },
  { id: "evening",   label: "Evening",   icon: "🌙" },
  { id: "anytime",   label: "Anytime",   icon: "✨" },
];

const THEMES = {
  cream: {
    label: "Cream",
    cream: "#F5EFE0",
    ink: "#1A1A1A",
    cardBg: "#FFFFFF",
    muted: "#F0EBE3",
    subtleBorder: "#E8E2D5",
  },
  dark: {
    label: "Midnight",
    cream: "#1A1A1A",
    ink: "#F5EFE0",
    cardBg: "#262626",
    muted: "#333333",
    subtleBorder: "#3A3A3A",
  },
  contrast: {
    label: "High contrast",
    cream: "#FFFFFF",
    ink: "#000000",
    cardBg: "#FFFFFF",
    muted: "#EEEEEE",
    subtleBorder: "#000000",
  },
};

// ---------- in-app articles ----------
// Each article unlocks based on a milestone trigger evaluated against the user's habits.
// Keep them short — 2–3 short paragraphs each, scannable for ADHD readers.
const ARTICLES = [
  {
    id: "welcome",
    title: "Welcome — read this first",
    badge: "Start here",
    icon: "👋",
    trigger: () => true, // always available on first open
    body: [
      "Hey. Quick heads up before you dive in: this app is designed for the long game, not for chasing a perfect streak in week one.",
      "Real habits aren't built by hitting 30 days in a row. They're built by showing up most days, missing some, and coming back. Your brain will try to convince you that one missed day ruins everything. It doesn't.",
      "A few things you'll notice as you use this: rest tokens you can earn and spend, a Never Miss Twice nudge, and a way to see your 30-day rate instead of just your streak. Each one is here to keep a slip-up from spiraling into a quit. Tap any habit to explore.",
    ],
  },
  {
    id: "first-habit",
    title: "Start with one. Seriously.",
    badge: "First habit added",
    icon: "🌱",
    trigger: ({ habits }) => habits.length >= 1,
    body: [
      "Most people make the same mistake on day one: they add eight habits, ride the motivation high for a week, and burn out.",
      "If this is your first habit, resist the urge to pile on more right away. Spend two weeks just on this one. Once it feels automatic — like brushing your teeth — *then* add the next.",
      "Your brain has limited willpower bandwidth, especially with ADHD. One habit at a time isn't a limitation. It's the cheat code.",
    ],
  },
  {
    id: "three-day",
    title: "The 3-day wall",
    badge: "3-day streak",
    icon: "🧱",
    trigger: ({ maxStreak }) => maxStreak >= 3,
    body: [
      "Three days in. This is where motivation usually drops off — the novelty wears off and the work feels like work. That's normal. It's not a sign you picked the wrong habit.",
      "From here, your job changes. It's no longer about feeling motivated. It's about lowering the friction so much that doing it is easier than skipping it. Lay out your gym clothes. Put the book on your pillow. Pre-fill the water bottle.",
      "The habit you'll keep is the one that's stupidly easy to start.",
    ],
  },
  {
    id: "missed-day",
    title: "Never miss twice",
    badge: "First missed day",
    icon: "🎯",
    trigger: ({ everMissed }) => everMissed,
    body: [
      "You missed a day. Good — now you get to use the most important rule in habit-building: never miss twice.",
      "One missed day is an incident. Two missed days in a row is the start of a new habit — the habit of skipping. The research is unambiguous on this: a single lapse has almost no effect on long-term habit formation. Two in a row roughly doubles the risk of dropping out.",
      "So forget yesterday. Don't punish yourself, don't try to 'make up' for it. Just do the thing today. That's the whole assignment.",
    ],
  },
  {
    id: "first-token",
    title: "You earned a rest token",
    badge: "10-day milestone",
    icon: "🪙",
    trigger: ({ habits }) => habits.some(h => (h.restTokens || 0) >= 1),
    body: [
      "Ten check-offs on a single habit. That's a rest token earned, and it stacks — every 10 completions, you bank another (up to 5).",
      "Here's why this matters: rest isn't the opposite of progress. In strength training, athletes who rest 1–2 days per week build more muscle than athletes who lift daily. The same is true for habits. Your nervous system, your motivation, your decision-making — all of these recover during rest.",
      "Spend a token by long-pressing any missed day in the calendar. It fills that day in and protects your streak. You earned the grace. Use it without guilt.",
    ],
  },
  {
    id: "thirty-day",
    title: "Thirty days. Now what?",
    badge: "30-day streak",
    icon: "📅",
    trigger: ({ maxStreak }) => maxStreak >= 30,
    body: [
      "There's an old myth that habits form in 21 days. The actual research (University College London, 2009) found the average is closer to 66 days, and it ranges from 18 to 254 depending on the habit and the person.",
      "What 30 days actually means: you've proven to yourself that you can do this. The neural pathways are forming. You're past the hardest part — the part where every rep felt like a decision.",
      "From here, focus less on streak count and more on consistency rate. Consider switching this habit's display to % mode (tap the streak number) — it's a healthier signal once you're past the early grind.",
    ],
  },
  {
    id: "broken-streak",
    title: "Don't mourn the streak",
    badge: "Long streak ended",
    icon: "🔄",
    trigger: ({ habits }) => habits.some(h => {
      const s = calculateStreak(h);
      const longest = (h.completions || []).length;
      return s === 0 && longest >= 14;
    }),
    body: [
      "A long streak ended. Right now your brain is telling you the work is wasted. It's lying.",
      "Streaks are a motivational tool, not a measure of progress. The neural pathways you built over those weeks didn't disappear when the counter reset — they're still there, and they get stronger every time you come back.",
      "What matters now isn't reclaiming the old number. It's the next check-off. Do today's. The streak rebuild starts the moment you stop staring at what you lost.",
    ],
  },
  {
    id: "hundred-day",
    title: "100 days. You're a different person.",
    badge: "100-day streak",
    icon: "💯",
    trigger: ({ maxStreak }) => maxStreak >= 100,
    body: [
      "A hundred days of anything changes you. Not just your behavior — your identity. You're no longer 'someone trying to do this thing.' You're 'someone who does this thing.'",
      "James Clear writes that every habit is a vote for the kind of person you want to become. You've cast a hundred votes. The election's over.",
      "Whatever you do next, do it as that person.",
    ],
  },
];

function getUnlockedArticles(state) {
  return ARTICLES.filter(a => a.trigger(state));
}

// ---------- date helpers ----------
const ymd = (d) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};
const todayKey = () => ymd(new Date());
const addDays = (date, n) => {
  const d = new Date(date);
  d.setDate(d.getDate() + n);
  return d;
};
const startOfWeek = (date) => {
  // week starts Monday
  const d = new Date(date);
  const day = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - day);
  d.setHours(0,0,0,0);
  return d;
};

// ---------- streak calculation ----------
// New rule: streak = number of completion days in the current active run.
// For daily habits, the run breaks the moment a day is missed.
// For weekly habits (N×/week), the run only breaks when a *completed past week*
// falls short of N — so a 3×/week habit with 12 completions in good weeks
// is a 12-day streak, not a 4-week streak.
// Pauses freeze the streak: paused day-ranges are skipped entirely.
function calculateStreak(habit) {
  const completions = (habit.completions || []).slice().sort();
  const tokenSpent = habit.tokenSpentDays || [];
  if (completions.length === 0 && tokenSpent.length === 0) return 0;

  const today = new Date();
  today.setHours(0,0,0,0);
  // Effective completion set = real completions ∪ token-rescued days
  const completionsSet = new Set([...completions, ...tokenSpent]);
  const isPausedOn = makePauseChecker(habit);

  // Walk backward from today, day by day. Count completion days.
  // Stop when we either hit a "broken" condition.
  let streak = 0;
  let cursor = new Date(today);
  // Look back at most ~5 years to keep things bounded.
  const HARD_LIMIT_DAYS = 365 * 5;

  if (habit.frequency === "daily") {
    // If today not done yet, give grace — start from yesterday.
    if (!completionsSet.has(ymd(cursor))) {
      cursor = addDays(cursor, -1);
    }
    let consecutiveMissed = 0;
    for (let i = 0; i < HARD_LIMIT_DAYS; i++) {
      const k = ymd(cursor);
      if (isPausedOn(cursor)) {
        // skip paused days, don't count, don't break
      } else if (completionsSet.has(k)) {
        streak++;
        consecutiveMissed = 0;
      } else {
        // missed day — break immediately for daily
        break;
      }
      cursor = addDays(cursor, -1);
    }
    return streak;
  }

  // Weekly habits — once a week's target is hit, every (non-paused) day of
  // that week counts toward the streak, not just check-off days. The active
  // run breaks at the first fully-elapsed past week that fell short.
  const target = getWeeklyTarget(habit);

  const weekHits = (weekStart) => {
    let n = 0;
    for (let i = 0; i < 7; i++) {
      const d = addDays(weekStart, i);
      if (isPausedOn(d)) continue;
      if (completionsSet.has(ymd(d))) n++;
    }
    return n;
  };

  // Non-paused days in [start, endInclusive].
  const activeDaysInRange = (start, endInclusive) => {
    let n = 0;
    let d = new Date(start);
    while (d <= endInclusive) {
      if (!isPausedOn(d)) n++;
      d = addDays(d, 1);
    }
    return n;
  };

  // Past weeks: walk back from the week before this one, crediting full weeks
  // (minus pauses) until we hit a week that didn't meet target.
  const currentWeekStart = startOfWeek(today);
  let weekCursor = addDays(currentWeekStart, -7);
  for (let w = 0; w < 260; w++) {
    if (weekHits(weekCursor) >= target) {
      const weekEnd = addDays(weekCursor, 6);
      streak += activeDaysInRange(weekCursor, weekEnd);
      weekCursor = addDays(weekCursor, -7);
    } else {
      break;
    }
  }

  // Current week: if target already met, credit every non-paused day through
  // today; otherwise credit just the actual completion days.
  if (weekHits(currentWeekStart) >= target) {
    streak += activeDaysInRange(currentWeekStart, today);
  } else {
    let day = new Date(currentWeekStart);
    while (day <= today) {
      if (!isPausedOn(day) && completionsSet.has(ymd(day))) streak++;
      day = addDays(day, 1);
    }
  }
  return streak;
}

// ---------- pause helper ----------
// habit.pauses = [{ start: 'YYYY-MM-DD', end: 'YYYY-MM-DD' | null }]
// end === null means currently paused (open-ended).
function makePauseChecker(habit) {
  const pauses = habit.pauses || [];
  if (pauses.length === 0) return () => false;
  return (date) => {
    const k = ymd(date);
    for (const p of pauses) {
      if (k >= p.start && (!p.end || k <= p.end)) return true;
    }
    return false;
  };
}
function isHabitPaused(habit) {
  return (habit.pauses || []).some(p => !p.end);
}

// ---------- sound feedback ----------
let _audioCtx = null;
function tryPop() {
  try {
    if (typeof window === "undefined") return;
    if (!_audioCtx) {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return;
      _audioCtx = new Ctor();
    }
    const ctx = _audioCtx;
    const t = ctx.currentTime;
    // Quick "ploop": frequency sweep up + envelope
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(420, t);
    osc.frequency.exponentialRampToValueAtTime(880, t + 0.09);
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(0.18, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.2);
  } catch (e) {}
}

// ---------- weekly progress for current week ----------
function weeklyProgress(habit) {
  const completions = new Set([...(habit.completions || []), ...(habit.tokenSpentDays || [])]);
  const ws = startOfWeek(new Date());
  let n = 0;
  for (let i = 0; i < 7; i++) {
    if (completions.has(ymd(addDays(ws, i)))) n++;
  }
  const target = getWeeklyTarget(habit);
  return { done: n, target };
}

// ---------- whether habit is "due" today ----------
function isDoneToday(habit) {
  const today = todayKey();
  return (habit.completions || []).includes(today) || (habit.tokenSpentDays || []).includes(today);
}

// A habit counts toward today's progress if it's daily, or if it's a weekly
// habit that still needs reps this week, or if it was already completed today.
// The "done today" clause keeps the denominator stable after the final rep of
// a weekly target — otherwise the total would shrink at the moment of completion.
function countsTowardToday(habit) {
  if (habit.frequency === "daily") return true;
  if (isDoneToday(habit)) return true;
  const wp = weeklyProgress(habit);
  return wp.done < wp.target;
}

// ---------- 30-day completion rate ----------
// For daily habits: completions in last 30 active (non-paused) days / 30
// For weekly habits: completions in last 30 days / (target × (30/7))
function completionRate30(habit) {
  const today = new Date();
  today.setHours(0,0,0,0);
  const completionsSet = new Set([...(habit.completions || []), ...(habit.tokenSpentDays || [])]);
  const isPausedOn = makePauseChecker(habit);

  let activeDays = 0;
  let hits = 0;
  for (let i = 0; i < 30; i++) {
    const d = addDays(today, -i);
    if (isPausedOn(d)) continue;
    activeDays++;
    if (completionsSet.has(ymd(d))) hits++;
  }
  if (activeDays === 0) return 0;

  if (habit.frequency === "daily") {
    return Math.round((hits / activeDays) * 100);
  }
  // weekly: expected hits = target × (activeDays / 7)
  const target = getWeeklyTarget(habit);
  const expected = target * (activeDays / 7);
  if (expected <= 0) return 0;
  return Math.min(100, Math.round((hits / expected) * 100));
}

// ---------- rest token economy ----------
// Earned: every 10 unique completion days (real completions only, not token-spent)
// award one token. Capped soft at 5 to keep meaning.
const TOKEN_THRESHOLD = 10;
const TOKEN_CAP = 5;
function tokensEarnedFor(completionCount) {
  return Math.min(TOKEN_CAP, Math.floor(completionCount / TOKEN_THRESHOLD));
}

// ============================================================
// SEED DATA — only written to Firestore for brand-new users
// ============================================================
function makeSeedHabits() {
  const base = (h) => ({
    pauses: [], restTokens: 0, tokenSpentDays: [], lastTokenAtCount: 0, displayMode: "streak", ...h,
  });
  return [
    base({ id: "h1", emoji: "💧", title: "Drink water",   frequency: "daily",  color: "sky",   timeOfDay: "anytime", createdAt: ymd(addDays(new Date(), -20)), completions: [ymd(addDays(new Date(),-1)),ymd(addDays(new Date(),-2)),ymd(addDays(new Date(),-3)),ymd(addDays(new Date(),-4)),ymd(addDays(new Date(),-6))] }),
    base({ id: "h2", emoji: "🏃", title: "Move my body",  frequency: "weekly", weeklyTarget: 3, color: "coral", timeOfDay: "anytime", createdAt: ymd(addDays(new Date(), -30)), completions: [ymd(addDays(new Date(),-2)),ymd(addDays(new Date(),-4)),ymd(addDays(new Date(),-6)),ymd(addDays(new Date(),-8)),ymd(addDays(new Date(),-10))] }),
    base({ id: "h3", emoji: "📚", title: "Read 10 pages", frequency: "daily",  color: "lemon", timeOfDay: "anytime", createdAt: ymd(addDays(new Date(), -15)), completions: [ymd(addDays(new Date(),-1)),ymd(addDays(new Date(),-2))] }),
  ];
}

// ============================================================
// ROOT
// ============================================================
export default function App() {
  // ── Auth ────────────────────────────────────────────────────
  const [user, setUser]               = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [signInError, setSignInError] = useState(null);

  // ── App data (all loaded from Firestore after sign-in) ──────
  const [firestoreLoaded, setFirestoreLoaded] = useState(false);
  const [habits,       setHabits]       = useState([]);
  const [theme,        setTheme]        = useState("cream");
  const [groupByTime,  setGroupByTime]  = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [articlesRead, setArticlesRead] = useState(new Set());
  const [articlesOpen, setArticlesOpen] = useState(false);
  const [activeArticle, setActiveArticle] = useState(null);
  const [draggingId,   setDraggingId]   = useState(null);
  const [confirmState, setConfirmState] = useState(null);
  const [editorOpen,   setEditorOpen]   = useState(false);
  const [editingHabit, setEditingHabit] = useState(null);
  const [calendarHabit, setCalendarHabit] = useState(null);

  // lastSync stores the JSON of each doc as last received from (or written to)
  // Firestore. Comparing prevents re-writing data we just received (loop guard).
  const lastSync = useRef({ habits: '', settings: '', articlesRead: '' });
  const autoShownWelcome = useRef(false);

  // ── Auth listener ────────────────────────────────────────────
  useEffect(() => {
    getRedirectResult(auth).catch(err => {
      console.error('Sign-in redirect failed:', err);
      setSignInError(err?.message || String(err));
    });
    return onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthLoading(false);
      if (!u) {
        setHabits([]);
        setTheme("cream");
        setGroupByTime(false);
        setArticlesRead(new Set());
        setActiveArticle(null);
        setFirestoreLoaded(false);
        lastSync.current = { habits: '', settings: '', articlesRead: '' };
        autoShownWelcome.current = false;
      }
    });
  }, []);

  // ── Firestore real-time listeners ────────────────────────────
  useEffect(() => {
    if (!user) return;

    let loaded = { habits: false, settings: false, articlesRead: false };
    const markLoaded = (key) => {
      loaded[key] = true;
      if (loaded.habits && loaded.settings && loaded.articlesRead) setFirestoreLoaded(true);
    };

    const habitsDocRef   = doc(db, 'users', user.uid, 'data', 'habits');
    const settingsDocRef = doc(db, 'users', user.uid, 'data', 'settings');
    const arDocRef       = doc(db, 'users', user.uid, 'data', 'articlesRead');

    const unsubHabits = onSnapshot(habitsDocRef, (snap) => {
      if (snap.exists()) {
        const list = snap.data().list ?? [];
        const json = JSON.stringify(list);
        if (json !== lastSync.current.habits) {
          lastSync.current.habits = json;
          setHabits(list);
        }
      } else if (!loaded.habits) {
        // Brand-new user — seed with examples and persist immediately
        const seeds = makeSeedHabits();
        lastSync.current.habits = JSON.stringify(seeds);
        setHabits(seeds);
        setDoc(habitsDocRef, { list: seeds.map(sanitizeHabit) });
      }
      markLoaded('habits');
    });

    const unsubSettings = onSnapshot(settingsDocRef, (snap) => {
      if (snap.exists()) {
        const d = snap.data();
        const json = JSON.stringify({ theme: d.theme, groupByTime: d.groupByTime });
        if (json !== lastSync.current.settings) {
          lastSync.current.settings = json;
          if (d.theme) setTheme(d.theme);
          if (typeof d.groupByTime === 'boolean') setGroupByTime(d.groupByTime);
        }
      }
      markLoaded('settings');
    });

    const unsubAR = onSnapshot(arDocRef, (snap) => {
      const ids = snap.exists() ? (snap.data().ids ?? []) : [];
      const json = JSON.stringify([...ids].sort());
      if (json !== lastSync.current.articlesRead) {
        lastSync.current.articlesRead = json;
        setArticlesRead(new Set(ids));
      }
      markLoaded('articlesRead');
    });

    return () => { unsubHabits(); unsubSettings(); unsubAR(); };
  }, [user?.uid]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Firestore write-through (skips writes that originated from Firestore) ─
  useEffect(() => {
    if (!user || !firestoreLoaded) return;
    const json = JSON.stringify(habits);
    if (json === lastSync.current.habits) return;
    lastSync.current.habits = json;
    setDoc(doc(db, 'users', user.uid, 'data', 'habits'), { list: habits.map(sanitizeHabit) });
  }, [habits]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!user || !firestoreLoaded) return;
    const json = JSON.stringify({ theme, groupByTime });
    if (json === lastSync.current.settings) return;
    lastSync.current.settings = json;
    setDoc(doc(db, 'users', user.uid, 'data', 'settings'), { theme, groupByTime });
  }, [theme, groupByTime]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!user || !firestoreLoaded) return;
    const arr = [...articlesRead].sort();
    const json = JSON.stringify(arr);
    if (json === lastSync.current.articlesRead) return;
    lastSync.current.articlesRead = json;
    setDoc(doc(db, 'users', user.uid, 'data', 'articlesRead'), { ids: arr });
  }, [articlesRead]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Welcome article auto-show (once per sign-in, after all data loads) ──
  useEffect(() => {
    if (!firestoreLoaded || autoShownWelcome.current) return;
    autoShownWelcome.current = true;
    if (!articlesRead.has('welcome')) setActiveArticle(ARTICLES[0]);
  }, [firestoreLoaded]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Auth actions ─────────────────────────────────────────────
  const handleSignIn  = () => {
    setSignInError(null);
    signInWithRedirect(auth, googleProvider).catch(err => {
      console.error('Sign-in start failed:', err);
      setSignInError(err?.message || String(err));
    });
  };
  const handleSignOut = () => { signOut(auth); setSettingsOpen(false); };

  // ------------ habit ops ------------
  const upsertHabit = (habit) => {
    setHabits(prev => {
      const exists = prev.find(h => h.id === habit.id);
      if (exists) return prev.map(h => h.id === habit.id ? habit : h);
      return [...prev, habit];
    });
  };
  const deleteHabit = (id) => setHabits(prev => prev.filter(h => h.id !== id));

  const toggleCompletion = (habitId, dateKey, opts = {}) => {
    let didComplete = false;
    let tokenEarned = false;
    setHabits(prev => prev.map(h => {
      if (h.id !== habitId) return h;
      const set = new Set(h.completions || []);
      if (set.has(dateKey)) {
        set.delete(dateKey);
        return { ...h, completions: Array.from(set).sort() };
      }
      set.add(dateKey);
      didComplete = true;
      const newCompletions = Array.from(set).sort();
      // Award tokens based on multiples of TOKEN_THRESHOLD crossed.
      // Each unique completion can only ever earn at most one token.
      const lastTokenAt = h.lastTokenAtCount || 0;
      const newCount = newCompletions.length;
      let newTokens = h.restTokens || 0;
      let newLastTokenAt = lastTokenAt;
      if (newCount > lastTokenAt && newCount % TOKEN_THRESHOLD === 0 && newTokens < TOKEN_CAP) {
        newTokens += 1;
        newLastTokenAt = newCount;
        tokenEarned = true;
      }
      return {
        ...h,
        completions: newCompletions,
        restTokens: newTokens,
        lastTokenAtCount: newLastTokenAt,
      };
    }));
    if (opts.celebrate && didComplete) {
      tryPop();
    }
    return { didComplete, tokenEarned };
  };

  const spendToken = (habitId, dateKey) => {
    setHabits(prev => prev.map(h => {
      if (h.id !== habitId) return h;
      if ((h.restTokens || 0) <= 0) return h;
      const spent = new Set(h.tokenSpentDays || []);
      if (spent.has(dateKey)) return h; // already spent on this day
      // Don't spend on a day already completed
      if ((h.completions || []).includes(dateKey)) return h;
      spent.add(dateKey);
      return {
        ...h,
        tokenSpentDays: Array.from(spent).sort(),
        restTokens: h.restTokens - 1,
      };
    }));
    tryPop();
  };

  const refundToken = (habitId, dateKey) => {
    setHabits(prev => prev.map(h => {
      if (h.id !== habitId) return h;
      const spent = new Set(h.tokenSpentDays || []);
      if (!spent.has(dateKey)) return h;
      spent.delete(dateKey);
      return {
        ...h,
        tokenSpentDays: Array.from(spent).sort(),
        restTokens: Math.min(TOKEN_CAP, (h.restTokens || 0) + 1),
      };
    }));
  };

  const toggleHabitDisplayMode = (habitId) => {
    setHabits(prev => prev.map(h => {
      if (h.id !== habitId) return h;
      return { ...h, displayMode: h.displayMode === "percent" ? "streak" : "percent" };
    }));
  };

  // ------------ articles ------------
  const articleState = {
    habits,
    maxStreak: habits.reduce((max, h) => Math.max(max, calculateStreak(h)), 0),
    everMissed: habits.some(h => {
      const created = new Date(h.createdAt);
      const today = new Date();
      const daysOld = Math.floor((today - created) / (1000 * 60 * 60 * 24));
      const completionsCount = (h.completions || []).length;
      return daysOld >= 2 && completionsCount < daysOld;
    }),
  };
  const unlockedArticles = getUnlockedArticles(articleState);
  const unreadCount = unlockedArticles.filter(a => !articlesRead.has(a.id)).length;

  const markArticleRead = (id) => {
    setArticlesRead(prev => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  };

  // ------------ derived ------------
  const dueHabits   = habits.filter(countsTowardToday);
  const totalToday  = dueHabits.length;
  const todayDone   = dueHabits.filter(isDoneToday).length;
  const longestStreak = habits.reduce((max, h) => Math.max(max, calculateStreak(h)), 0);

  if (authLoading)     return <LoadingSpinner />;
  if (!user)           return <WelcomeScreen onSignIn={handleSignIn} error={signInError} />;
  if (!firestoreLoaded) return <LoadingSpinner theme={theme} />;

  return (
    <div className="min-h-screen w-full font-body relative overflow-x-hidden" style={{ background: "var(--cream)" }}>
      <StyleBlock theme={theme} />
      <GrainOverlay />

      {/* Header */}
      <header className="px-5 pt-8 pb-2 max-w-md mx-auto">
        <div className="flex items-center justify-between mb-4">
          <p className="text-xs uppercase tracking-[0.2em] text-stone-500">
            {new Date().toLocaleDateString(undefined, { weekday: "long" })} · {new Date().toLocaleDateString(undefined, { month: "short", day: "numeric" })}
          </p>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setArticlesOpen(true)}
              className="w-9 h-9 grid place-items-center rounded-lg relative"
              style={{ color: "var(--ink)" }}
              aria-label="Wisdom inbox"
            >
              <BookOpen className="w-5 h-5" strokeWidth={2.5} />
              {unreadCount > 0 && (
                <span
                  className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full text-[10px] font-bold grid place-items-center num"
                  style={{ background: "#FF6B5C", color: "#1A1A1A", border: "1.5px solid var(--ink)" }}
                >
                  {unreadCount}
                </span>
              )}
            </button>
            <button
              onClick={() => setSettingsOpen(true)}
              className="w-9 h-9 grid place-items-center rounded-lg"
              style={{ color: "var(--ink)" }}
              aria-label="Settings"
            >
              <Settings className="w-5 h-5" strokeWidth={2.5} />
            </button>
          </div>
        </div>

        <DailyQuote />

        {/* Stats strip */}
        <div className="grid grid-cols-3 gap-2 mt-5">
          <StatBlock label="today" value={`${todayDone}/${totalToday || 0}`} icon={<Check className="w-4 h-4" strokeWidth={3}/>} accent="#FFD23F" />
          <StatBlock label="best streak" value={longestStreak} icon={<Flame className="w-4 h-4" strokeWidth={3}/>} accent="#FF6B5C" />
          <StatBlock label="habits" value={habits.length - habits.filter(isHabitPaused).length} icon={<TrendingUp className="w-4 h-4" strokeWidth={3}/>} accent="#6BCB9C" />
        </div>
      </header>

      {/* Main */}
      <main className="px-5 pt-4 pb-32 max-w-md mx-auto">
        <HabitList
          habits={habits}
          groupByTime={groupByTime}
          draggingId={draggingId}
          setDraggingId={setDraggingId}
          onReorder={(newHabits) => setHabits(newHabits)}
          onToggle={(id, date) => toggleCompletion(id, date, { celebrate: true })}
          onOpenCalendar={(h) => setCalendarHabit(h)}
          onToggleDisplayMode={toggleHabitDisplayMode}
        />
      </main>

      {/* FAB */}
      <button
        onClick={() => { setEditingHabit(null); setEditorOpen(true); }}
        className="fixed bottom-6 right-6 z-30 w-16 h-16 rounded-full grid place-items-center brutal-shadow"
        style={{ background: "var(--ink)", color: "var(--cream)" }}
        aria-label="Add habit"
      >
        <Plus className="w-7 h-7" strokeWidth={3.5} />
      </button>

      {/* Editor */}
      {editorOpen && (
        <HabitEditor
          habit={editingHabit}
          onClose={() => { setEditorOpen(false); setEditingHabit(null); }}
          onSave={(h) => { upsertHabit(h); setEditorOpen(false); setEditingHabit(null); }}
        />
      )}

      {/* Calendar modal */}
      {calendarHabit && (
        <CalendarModal
          habit={habits.find(h => h.id === calendarHabit.id)}
          onClose={() => setCalendarHabit(null)}
          onToggle={(date) => toggleCompletion(calendarHabit.id, date)}
          onSpendToken={(date) => {
            const h = habits.find(h => h.id === calendarHabit.id);
            if (!h || (h.restTokens || 0) <= 0) return;
            setConfirmState({
              title: "Spend a rest token?",
              message: `This will fill in ${date} as completed and protect your streak. You have ${h.restTokens} token${h.restTokens === 1 ? "" : "s"} left.`,
              confirmLabel: "Spend token",
              danger: false,
              onConfirm: () => {
                spendToken(calendarHabit.id, date);
                setConfirmState(null);
              },
            });
          }}
          onRefundToken={(date) => refundToken(calendarHabit.id, date)}
          onToggleDisplayMode={() => toggleHabitDisplayMode(calendarHabit.id)}
          onEdit={() => {
            const h = habits.find(h => h.id === calendarHabit.id);
            setCalendarHabit(null);
            setEditingHabit(h);
            setEditorOpen(true);
          }}
          onTogglePause={() => {
            setHabits(prev => prev.map(h => {
              if (h.id !== calendarHabit.id) return h;
              const pauses = h.pauses || [];
              const open = pauses.find(p => !p.end);
              const today = todayKey();
              if (open) {
                // resume: set end to yesterday so today and onward are active
                const yesterday = ymd(addDays(new Date(), -1));
                return {
                  ...h,
                  pauses: pauses.map(p => p === open ? { ...p, end: yesterday } : p)
                };
              }
              return { ...h, pauses: [...pauses, { start: today, end: null }] };
            }));
          }}
          onDelete={() => {
            const h = habits.find(h => h.id === calendarHabit.id);
            setConfirmState({
              title: "Delete this habit?",
              message: `Are you sure you want to delete "${h?.title}"? All your progress, streak history, and rest tokens for this habit will be permanently lost. This can't be undone.`,
              confirmLabel: "Yes, delete it",
              danger: true,
              onConfirm: () => {
                deleteHabit(calendarHabit.id);
                setCalendarHabit(null);
                setConfirmState(null);
              },
            });
          }}
        />
      )}

      {/* Settings */}
      {settingsOpen && (
        <SettingsModal
          theme={theme}
          setTheme={setTheme}
          groupByTime={groupByTime}
          setGroupByTime={setGroupByTime}
          habits={habits}
          setHabits={setHabits}
          articlesRead={articlesRead}
          setArticlesRead={setArticlesRead}
          user={user}
          onSignOut={handleSignOut}
          onClose={() => setSettingsOpen(false)}
        />
      )}

      {/* Articles inbox */}
      {articlesOpen && (
        <ArticlesModal
          articles={unlockedArticles}
          articlesRead={articlesRead}
          activeArticle={activeArticle}
          setActiveArticle={setActiveArticle}
          markRead={markArticleRead}
          onClose={() => { setArticlesOpen(false); setActiveArticle(null); }}
        />
      )}

      {/* Auto-open welcome article on first launch */}
      {activeArticle && !articlesOpen && (
        <ArticleReader
          article={activeArticle}
          onClose={() => { markArticleRead(activeArticle.id); setActiveArticle(null); }}
        />
      )}

      {/* Confirm modal */}
      {confirmState && (
        <ConfirmModal
          state={confirmState}
          onCancel={() => setConfirmState(null)}
        />
      )}
    </div>
  );
}

// ============================================================
// COMPONENTS
// ============================================================

function DailyQuote() {
  const quote = getDailyQuote();
  return (
    <div className="relative pt-1">
      <div
        className="absolute -top-3 -left-1 font-display leading-none select-none pointer-events-none"
        style={{ fontSize: "4rem", color: "rgba(128,128,128,0.18)" }}
        aria-hidden
      >
        “
      </div>
      <p className="font-display leading-snug relative z-10" style={{ fontSize: "1.35rem", fontWeight: 800, color: "var(--ink)" }}>
        {quote.text}
      </p>
      <div className="flex items-center gap-2 mt-2 relative z-10">
        <span className="inline-block w-5 h-[2px]" style={{ background: "var(--ink)" }} />
        <p className="text-[11px] font-bold tracking-wide" style={{ color: "var(--ink)" }}>
          {quote.author}
        </p>
        <p className="text-[10px] text-stone-500 font-medium">— {quote.role}</p>
      </div>
    </div>
  );
}

function StatBlock({ label, value, icon, accent }) {
  return (
    <div className="brutal-card p-3" style={{ background: "var(--card-bg)" }}>
      <div className="flex items-center gap-1.5 text-stone-500 text-[10px] uppercase tracking-wider font-bold">
        <span className="grid place-items-center w-5 h-5 rounded" style={{ background: accent, color: "#1A1A1A" }}>{icon}</span>
        {label}
      </div>
      <div className="font-display text-3xl mt-0.5 leading-none num" style={{ color: "var(--ink)" }}>{value}</div>
    </div>
  );
}

function HabitList({ habits, groupByTime, draggingId, setDraggingId, onReorder, onToggle, onOpenCalendar, onToggleDisplayMode }) {
  if (habits.length === 0) {
    return (
      <div className="text-center py-20">
        <div className="text-6xl mb-4">🌱</div>
        <p className="font-display text-2xl mb-2" style={{ color: "var(--ink)" }}>No habits yet.</p>
        <p className="text-stone-500">Tap the + to plant your first one.</p>
      </div>
    );
  }

  // Drag-reorder handlers
  const handleDragStart = (e, id) => {
    setDraggingId(id);
    try { e.dataTransfer.effectAllowed = "move"; } catch (err) {}
  };
  const handleDragOver = (e, overId) => {
    e.preventDefault();
    if (!draggingId || draggingId === overId) return;
    const fromIdx = habits.findIndex(h => h.id === draggingId);
    const toIdx = habits.findIndex(h => h.id === overId);
    if (fromIdx === -1 || toIdx === -1) return;
    const next = habits.slice();
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    onReorder(next);
  };
  const handleDragEnd = () => setDraggingId(null);

  if (!groupByTime) {
    return (
      <div className="space-y-2.5">
        {habits.map((h, i) => (
          <HabitCard
            key={h.id}
            habit={h}
            index={i}
            isDragging={draggingId === h.id}
            onDragStart={(e) => handleDragStart(e, h.id)}
            onDragOver={(e) => handleDragOver(e, h.id)}
            onDragEnd={handleDragEnd}
            onToggle={onToggle}
            onOpenCalendar={onOpenCalendar}
            onToggleDisplayMode={onToggleDisplayMode}
          />
        ))}
      </div>
    );
  }

  // Group by time of day, preserve order within each bucket
  const buckets = {};
  TIME_BUCKETS.forEach(b => buckets[b.id] = []);
  habits.forEach((h, i) => {
    const bucket = h.timeOfDay || "anytime";
    (buckets[bucket] || buckets.anytime).push({ habit: h, originalIndex: i });
  });

  return (
    <div className="space-y-5">
      {TIME_BUCKETS.map(b => {
        const items = buckets[b.id] || [];
        if (items.length === 0) return null;
        return (
          <div key={b.id}>
            <div className="flex items-center gap-2 mb-2 px-1">
              <span className="text-base">{b.icon}</span>
              <h2 className="font-display text-sm uppercase tracking-wider" style={{ color: "var(--ink)", opacity: 0.7 }}>
                {b.label}
              </h2>
              <div className="flex-1 h-px" style={{ background: "var(--ink)", opacity: 0.15 }} />
              <span className="text-[11px] font-bold num" style={{ color: "var(--ink)", opacity: 0.5 }}>
                {items.filter(it => isDoneToday(it.habit)).length}/{items.length}
              </span>
            </div>
            <div className="space-y-2.5">
              {items.map(({ habit, originalIndex }) => (
                <HabitCard
                  key={habit.id}
                  habit={habit}
                  index={originalIndex}
                  isDragging={draggingId === habit.id}
                  onDragStart={(e) => handleDragStart(e, habit.id)}
                  onDragOver={(e) => handleDragOver(e, habit.id)}
                  onDragEnd={handleDragEnd}
                  onToggle={onToggle}
                  onOpenCalendar={onOpenCalendar}
                  onToggleDisplayMode={onToggleDisplayMode}
                />
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function HabitCard({ habit, index, isDragging, onDragStart, onDragOver, onDragEnd, onToggle, onOpenCalendar, onToggleDisplayMode }) {
  const accent = ACCENT_COLORS.find(c => c.id === habit.color) || ACCENT_COLORS[0];
  const done = isDoneToday(habit);
  const streak = calculateStreak(habit);
  const wp = weeklyProgress(habit);
  const freqLabel = getFrequencyLabel(habit);
  const paused = isHabitPaused(habit);
  const tokens = habit.restTokens || 0;
  const showPercent = habit.displayMode === "percent";
  const rate = completionRate30(habit);

  // long-press detection for mobile drag
  const [longPressArmed, setLongPressArmed] = useState(false);
  const longPressTimer = useRef(null);
  const pointerStart = useRef(null);

  const onPointerDown = (e) => {
    pointerStart.current = { x: e.clientX, y: e.clientY };
    longPressTimer.current = setTimeout(() => {
      setLongPressArmed(true);
    }, 450);
  };
  const onPointerMove = (e) => {
    if (!pointerStart.current) return;
    const dx = e.clientX - pointerStart.current.x;
    const dy = e.clientY - pointerStart.current.y;
    if (Math.abs(dx) + Math.abs(dy) > 8) {
      // moved before long press fired — cancel
      clearTimeout(longPressTimer.current);
    }
  };
  const onPointerUp = () => {
    clearTimeout(longPressTimer.current);
    pointerStart.current = null;
    // allow click to fire normally when not in drag mode
    setTimeout(() => setLongPressArmed(false), 50);
  };

  const cardClickable = !longPressArmed && !isDragging;

  return (
    <div
      draggable={longPressArmed || true /* desktop dragging always works */}
      onDragStart={(e) => { if (longPressArmed || window.matchMedia("(hover: hover)").matches) onDragStart(e); else e.preventDefault(); }}
      onDragOver={onDragOver}
      onDragEnd={() => { onDragEnd(); setLongPressArmed(false); }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      role="button"
      tabIndex={0}
      onClick={(e) => { if (cardClickable) onOpenCalendar(habit); }}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onOpenCalendar(habit); } }}
      className="brutal-card relative overflow-hidden card-enter cursor-pointer select-none group"
      style={{
        background: done ? accent.soft : "var(--card-bg)",
        animationDelay: `${index * 60}ms`,
        opacity: paused ? 0.55 : (isDragging ? 0.4 : 1),
        transition: "opacity 0.15s",
      }}
    >
      {/* color tag stripe */}
      <div className="absolute left-0 top-0 bottom-0 w-2 pointer-events-none" style={{ background: accent.bg }} />

      <div className="flex items-center gap-3 pl-4 pr-3 py-3">
        {/* emoji or paused indicator */}
        <div className="shrink-0 w-12 h-12 grid place-items-center text-3xl relative">
          {paused ? <Pause className="w-7 h-7" strokeWidth={3} fill="currentColor" style={{ color: "var(--ink)" }}/> : habit.emoji}
        </div>

        {/* title + frequency */}
        <div className="flex-1 min-w-0">
          <h3
            className={`font-display truncate leading-tight ${done ? "line-through opacity-60" : ""}`}
            style={{ fontSize: "1.1rem", color: "var(--ink)" }}
          >
            {habit.title}
          </h3>
          <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
            <span className="text-[11px] text-stone-500 font-medium">
              {paused ? "Paused" : freqLabel}
            </span>
            {!paused && habit.frequency !== "daily" && (
              <>
                <span className="text-stone-300 text-[10px]">•</span>
                <span className="text-[11px] font-bold text-stone-700 num">
                  {wp.done}/{wp.target} this week
                </span>
              </>
            )}
            {tokens > 0 && (
              <>
                <span className="text-stone-300 text-[10px]">•</span>
                <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-stone-700 num" title={`${tokens} rest token${tokens===1?"":"s"}`}>
                  🪙 {tokens}
                </span>
              </>
            )}
          </div>
        </div>

        {/* streak / percent — tap to toggle */}
        <button
          onClick={(e) => { e.stopPropagation(); onToggleDisplayMode(habit.id); }}
          className="shrink-0 flex flex-col items-center justify-center px-1 min-w-[42px] rounded-lg"
          style={{ background: "transparent" }}
          aria-label="Toggle streak/percent"
          title="Tap to toggle streak/30-day %"
        >
          {showPercent ? (
            <>
              <span
                className="font-display leading-none num"
                style={{ fontSize: "1.25rem", color: rate >= 50 ? "var(--ink)" : "#C4BCA8" }}
              >
                {rate}%
              </span>
              <span className="text-[8px] font-bold uppercase tracking-wider mt-1" style={{ color: rate >= 50 ? "#FF6B5C" : "#C4BCA8" }}>
                30d
              </span>
            </>
          ) : (
            <>
              <span
                className="font-display leading-none num"
                style={{ fontSize: "1.5rem", color: streak > 0 ? "var(--ink)" : "#C4BCA8" }}
              >
                {streak}
              </span>
              <Flame
                className="w-4 h-4 mt-0.5"
                strokeWidth={2.5}
                style={{ color: streak > 0 ? "#FF6B5C" : "#C4BCA8" }}
                fill={streak > 0 ? "#FF6B5C" : "none"}
              />
            </>
          )}
        </button>

        {/* checkmark button OR grip handle when long-press armed */}
        {longPressArmed ? (
          <div className="shrink-0 w-12 h-12 grid place-items-center" style={{ color: "var(--ink)" }}>
            <GripVertical className="w-6 h-6" strokeWidth={2.5}/>
          </div>
        ) : (
          <button
            onClick={(e) => {
              e.stopPropagation();
              if (paused) return;
              onToggle(habit.id, todayKey());
            }}
            disabled={paused}
            className="shrink-0 w-12 h-12 rounded-2xl grid place-items-center transition-all check-btn"
            style={{
              background: done ? accent.bg : "var(--card-bg)",
              border: "2.5px solid var(--ink)",
              boxShadow: done ? "none" : "3px 3px 0 var(--ink)",
              transform: done ? "translate(3px, 3px)" : "none",
              opacity: paused ? 0.4 : 1,
            }}
            aria-label={done ? "Mark incomplete" : "Mark complete"}
          >
            <Check
              className="w-6 h-6"
              strokeWidth={4}
              style={{ color: done ? "#1A1A1A" : "#D4CDB8" }}
            />
          </button>
        )}
      </div>
    </div>
  );
}

// ============================================================
// CALENDAR MODAL — fill in missed days, edit/delete habit
// ============================================================
function CalendarModal({ habit, onClose, onToggle, onEdit, onTogglePause, onDelete, onSpendToken, onRefundToken, onToggleDisplayMode }) {
  const [monthOffset, setMonthOffset] = useState(0);
  if (!habit) return null;

  const accent = ACCENT_COLORS.find(c => c.id === habit.color) || ACCENT_COLORS[0];
  const completions = new Set(habit.completions || []);
  const paused = isHabitPaused(habit);
  const isPausedOn = makePauseChecker(habit);

  const today = new Date();
  const viewDate = new Date(today.getFullYear(), today.getMonth() + monthOffset, 1);
  const monthName = viewDate.toLocaleDateString(undefined, { month: "long", year: "numeric" });
  const firstDay = new Date(viewDate.getFullYear(), viewDate.getMonth(), 1);
  const daysInMonth = new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 0).getDate();
  // pad to start week monday
  const startPad = (firstDay.getDay() + 6) % 7;

  const cells = [];
  for (let i = 0; i < startPad; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push(new Date(viewDate.getFullYear(), viewDate.getMonth(), d));
  }

  const weekHeaders = ["M","T","W","T","F","S","S"];
  const totalDone = (habit.completions || []).length;
  const currentStreak = calculateStreak(habit);
  const rate = completionRate30(habit);
  const tokens = habit.restTokens || 0;

  // long-press detection on day cells
  const longPressTimer = useRef(null);
  const longPressed = useRef(false);

  const handleCellPointerDown = (k, isFuture, done, isTokenSpent, dayInPast) => {
    longPressed.current = false;
    if (isFuture || done) return;
    longPressTimer.current = setTimeout(() => {
      longPressed.current = true;
      if (isTokenSpent) {
        // refund the token directly (less destructive than confirm flow)
        onRefundToken(k);
      } else if (tokens > 0 && dayInPast) {
        onSpendToken(k);
      }
    }, 450);
  };
  const handleCellPointerUp = () => {
    clearTimeout(longPressTimer.current);
  };

  return (
    <Modal onClose={onClose} title={habit.title} emoji={habit.emoji}>
      {/* Stats row — 3 up */}
      <div className="grid grid-cols-3 gap-2 mb-3">
        <button
          onClick={onToggleDisplayMode}
          className="brutal-card-sm p-3 text-left transition-transform active:scale-95"
          style={{ background: habit.displayMode === "streak" ? accent.soft : "var(--card-bg)" }}
          title="Tap to set as card display"
        >
          <div className="text-[10px] uppercase tracking-wider font-bold" style={{ color: "#1A1A1A", opacity: 0.7 }}>Streak</div>
          <div className="font-display text-xl leading-none mt-1 num flex items-center gap-1" style={{ color: "var(--ink)" }}>
            {currentStreak}
            <Flame className="w-4 h-4" style={{ color: "#FF6B5C" }} strokeWidth={2.5} fill="#FF6B5C"/>
          </div>
        </button>
        <button
          onClick={onToggleDisplayMode}
          className="brutal-card-sm p-3 text-left transition-transform active:scale-95"
          style={{ background: habit.displayMode === "percent" ? accent.soft : "var(--card-bg)" }}
          title="Tap to set as card display"
        >
          <div className="text-[10px] uppercase tracking-wider font-bold" style={{ color: "#1A1A1A", opacity: 0.7 }}>30-day rate</div>
          <div className="font-display text-xl leading-none mt-1 num" style={{ color: "var(--ink)" }}>
            {rate}<span className="text-sm">%</span>
          </div>
        </button>
        <div className="brutal-card-sm p-3" style={{ background: "var(--card-bg)" }}>
          <div className="text-[10px] uppercase tracking-wider font-bold text-stone-500">Total</div>
          <div className="font-display text-xl leading-none mt-1 num" style={{ color: "var(--ink)" }}>{totalDone}</div>
        </div>
      </div>

      {/* Token balance bar */}
      <div className="brutal-card-sm px-3 py-2 mb-3 flex items-center gap-2" style={{ background: tokens > 0 ? "#FFF4C2" : "var(--muted)" }}>
        <span className="text-base">🪙</span>
        <div className="flex-1 min-w-0">
          <p className="text-[10px] uppercase tracking-wider font-bold" style={{ color: "#1A1A1A", opacity: 0.7 }}>Rest tokens</p>
          <p className="text-xs font-bold leading-tight" style={{ color: "#1A1A1A" }}>
            {tokens === 0
              ? `Earn one every ${TOKEN_THRESHOLD} completions`
              : `${tokens} available — long-press a missed day to spend one`}
          </p>
        </div>
        <span className="font-display text-2xl leading-none num" style={{ color: "#1A1A1A" }}>{tokens}</span>
      </div>

      <p className="text-xs text-stone-500 font-medium mb-3">
        Tap a day to mark done. Long-press a past missed day to spend a rest token.
      </p>

      <div className="flex items-center justify-between mb-3">
        <button onClick={() => setMonthOffset(o => o - 1)} className="brutal-card-sm w-9 h-9 grid place-items-center" style={{ background: "var(--card-bg)", color: "var(--ink)" }}>
          <ChevronLeft className="w-5 h-5" strokeWidth={3}/>
        </button>
        <h4 className="font-display text-xl" style={{ color: "var(--ink)" }}>{monthName}</h4>
        <button
          onClick={() => setMonthOffset(o => o + 1)}
          disabled={monthOffset >= 0}
          className="brutal-card-sm w-9 h-9 grid place-items-center disabled:opacity-30"
          style={{ background: "var(--card-bg)", color: "var(--ink)" }}
        >
          <ChevronRight className="w-5 h-5" strokeWidth={3}/>
        </button>
      </div>

      <div className="grid grid-cols-7 gap-1.5 mb-1">
        {weekHeaders.map((w, i) => (
          <div key={i} className="text-center text-[10px] uppercase tracking-wider font-bold text-stone-400">{w}</div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1.5">
        {cells.map((d, i) => {
          if (!d) return <div key={i} />;
          const k = ymd(d);
          const done = completions.has(k);
          const isToday = k === todayKey();
          const isFuture = d > today;
          const dayInPast = !isFuture && !isToday;
          const dayPaused = isPausedOn(d);
          const isTokenSpent = (habit.tokenSpentDays || []).includes(k);
          return (
            <button
              key={i}
              disabled={isFuture}
              onPointerDown={() => handleCellPointerDown(k, isFuture, done, isTokenSpent, dayInPast)}
              onPointerUp={handleCellPointerUp}
              onPointerCancel={handleCellPointerUp}
              onPointerLeave={handleCellPointerUp}
              onClick={() => {
                if (longPressed.current) { longPressed.current = false; return; }
                onToggle(k);
              }}
              className="aspect-square rounded-lg grid place-items-center text-sm font-bold transition-all relative disabled:opacity-30 num"
              style={{
                background: done ? accent.bg : (isTokenSpent ? "#FFF4C2" : (dayPaused ? "var(--muted)" : "var(--card-bg)")),
                border: isToday ? "2.5px solid var(--ink)" : "2px solid var(--subtle-border)",
                color: done || isTokenSpent ? "#1A1A1A" : (dayPaused ? "#999" : "var(--ink)"),
                boxShadow: done || isTokenSpent ? "2px 2px 0 var(--ink)" : "none",
                opacity: dayPaused && !done && !isTokenSpent ? 0.5 : 1,
              }}
            >
              {d.getDate()}
              {done && !isTokenSpent && <Check className="absolute bottom-0.5 right-0.5 w-3 h-3" strokeWidth={4}/>}
              {isTokenSpent && <span className="absolute bottom-0 right-0.5 text-[10px] leading-none">🪙</span>}
              {!done && !isTokenSpent && dayPaused && (
                <Pause className="absolute bottom-0.5 right-0.5 w-2.5 h-2.5" strokeWidth={3} fill="currentColor"/>
              )}
            </button>
          );
        })}
      </div>

      {/* Pause / Resume row */}
      <button
        onClick={onTogglePause}
        className="w-full mt-4 py-2.5 rounded-xl font-bold text-sm flex items-center justify-center gap-2"
        style={{
          background: paused ? accent.soft : "var(--muted)",
          border: "2px solid var(--ink)",
          color: "var(--ink)",
        }}
      >
        {paused ? (
          <>
            <Play className="w-4 h-4" strokeWidth={2.5} fill="currentColor"/>
            Resume habit
          </>
        ) : (
          <>
            <Pause className="w-4 h-4" strokeWidth={2.5} fill="currentColor"/>
            Pause habit (freeze streak)
          </>
        )}
      </button>

      {/* Edit / Delete actions */}
      <div className="mt-3 flex gap-2">
        <button
          onClick={onEdit}
          className="flex-1 py-3 rounded-xl font-bold text-sm flex items-center justify-center gap-2"
          style={{
            background: "var(--card-bg)",
            color: "var(--ink)",
            border: "2.5px solid var(--ink)",
            boxShadow: "3px 3px 0 var(--ink)",
          }}
        >
          <Edit3 className="w-4 h-4" strokeWidth={2.5}/>
          Edit habit
        </button>
        <button
          onClick={onDelete}
          className="px-4 py-3 rounded-xl font-bold text-sm flex items-center justify-center gap-2"
          style={{
            background: "var(--card-bg)",
            border: "2.5px solid var(--ink)",
            boxShadow: "3px 3px 0 var(--ink)",
            color: "#C73E1D",
          }}
          aria-label="Delete habit"
        >
          <Trash2 className="w-4 h-4" strokeWidth={2.5}/>
        </button>
      </div>
    </Modal>
  );
}

// ============================================================
// EDITOR (Add / Edit habit)
// ============================================================
function HabitEditor({ habit, onClose, onSave }) {
  const [emoji, setEmoji] = useState(habit?.emoji || "✨");
  const [title, setTitle] = useState(habit?.title || "");
  const [frequency, setFrequency] = useState(habit?.frequency || "daily");
  const [weeklyTarget, setWeeklyTarget] = useState(habit?.weeklyTarget || 3);
  const [color, setColor] = useState(habit?.color || ACCENT_COLORS[Math.floor(Math.random()*ACCENT_COLORS.length)].id);
  const [timeOfDay, setTimeOfDay] = useState(habit?.timeOfDay || "anytime");
  const [emojiPickerOpen, setEmojiPickerOpen] = useState(false);
  const isEditing = !!habit;
  const titleRef = useRef(null);

  useEffect(() => {
    setTimeout(() => titleRef.current?.focus(), 100);
  }, []);

  const save = () => {
    const t = title.trim();
    if (!t) {
      titleRef.current?.focus();
      return;
    }
    onSave({
      id: habit?.id || `h_${Date.now()}_${Math.random().toString(36).slice(2,7)}`,
      emoji,
      title: t,
      frequency,
      ...(frequency === "weekly" && { weeklyTarget }),
      color,
      timeOfDay,
      pauses: habit?.pauses || [],
      createdAt: habit?.createdAt || todayKey(),
      completions: habit?.completions || [],
    });
  };

  return (
    <Modal onClose={onClose} title={isEditing ? "Edit habit" : "New habit"}>
      {/* Emoji + title */}
      <div className="flex gap-3 mb-5">
        <button
          onClick={() => setEmojiPickerOpen(v => !v)}
          className="w-20 h-20 rounded-2xl text-4xl grid place-items-center shrink-0 brutal-card-sm"
          style={{ background: "var(--card-bg)" }}
        >
          {emoji}
        </button>
        <div className="flex-1">
          <label className="text-[10px] uppercase tracking-wider font-bold text-stone-500">Habit name</label>
          <input
            ref={titleRef}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Drink water"
            maxLength={40}
            className="w-full mt-1 px-3 py-3 rounded-xl font-display text-lg outline-none brutal-card-sm"
            style={{ background: "var(--card-bg)" }}
          />
        </div>
      </div>

      {emojiPickerOpen && (
        <div className="mb-5 p-3 brutal-card-sm" style={{ background: "var(--card-bg)" }}>
          <div className="grid grid-cols-8 gap-1.5 max-h-40 overflow-y-auto">
            {EMOJI_LIBRARY.map(e => (
              <button
                key={e}
                onClick={() => { setEmoji(e); setEmojiPickerOpen(false); }}
                className="aspect-square text-xl rounded-lg hover:bg-stone-100 grid place-items-center"
                style={{ background: emoji === e ? "var(--cream)" : "transparent" }}
              >
                {e}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Frequency */}
      <div className="mb-5">
        <label className="text-[10px] uppercase tracking-wider font-bold text-stone-500">How often?</label>
        <div className="grid grid-cols-2 gap-2 mt-2">
          <button
            onClick={() => setFrequency("daily")}
            className="px-3 py-2.5 rounded-xl text-sm font-bold transition-all"
            style={{
              background: frequency === "daily" ? "var(--ink)" : "var(--card-bg)",
              color: frequency === "daily" ? "var(--cream)" : "var(--ink)",
              border: "2.5px solid var(--ink)",
              boxShadow: frequency === "daily" ? "none" : "2px 2px 0 var(--ink)",
              transform: frequency === "daily" ? "translate(2px,2px)" : "none",
            }}
          >
            Every day
          </button>
          <button
            onClick={() => setFrequency("weekly")}
            className="px-3 py-2.5 rounded-xl text-sm font-bold transition-all"
            style={{
              background: frequency === "weekly" ? "var(--ink)" : "var(--card-bg)",
              color: frequency === "weekly" ? "var(--cream)" : "var(--ink)",
              border: "2.5px solid var(--ink)",
              boxShadow: frequency === "weekly" ? "none" : "2px 2px 0 var(--ink)",
              transform: frequency === "weekly" ? "translate(2px,2px)" : "none",
            }}
          >
            Custom / week
          </button>
        </div>

        {frequency === "weekly" && (
          <div className="mt-3 p-3 brutal-card-sm" style={{ background: "var(--card-bg)" }}>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-stone-600">Times per week</span>
              <span className="font-display text-2xl leading-none num" style={{ color: "var(--ink)" }}>
                {weeklyTarget}<span className="text-sm text-stone-400">/7</span>
              </span>
            </div>
            <div className="grid grid-cols-6 gap-1.5">
              {[1,2,3,4,5,6].map(n => (
                <button
                  key={n}
                  onClick={() => setWeeklyTarget(n)}
                  className="aspect-square rounded-lg font-bold transition-all num"
                  style={{
                    background: weeklyTarget === n ? "var(--ink)" : "var(--cream)",
                    color: weeklyTarget === n ? "var(--cream)" : "var(--ink)",
                    border: "2px solid var(--ink)",
                    boxShadow: weeklyTarget === n ? "none" : "1.5px 1.5px 0 var(--ink)",
                    transform: weeklyTarget === n ? "translate(1.5px,1.5px)" : "none",
                  }}
                >
                  {n}
                </button>
              ))}
            </div>
            <p className="text-[11px] text-stone-500 mt-2 leading-snug">
              Hit it {weeklyTarget} {weeklyTarget === 1 ? "time" : "times"} any week. Streak counts every day you check it off — miss the weekly target and the streak ends.
            </p>
          </div>
        )}
      </div>

      {/* Color */}
      <div className="mb-5">
        <label className="text-[10px] uppercase tracking-wider font-bold text-stone-500">Color tag</label>
        <div className="flex gap-2 mt-2 flex-wrap">
          {ACCENT_COLORS.map(c => (
            <button
              key={c.id}
              onClick={() => setColor(c.id)}
              className="w-10 h-10 rounded-full transition-transform"
              style={{
                background: c.bg,
                border: "2.5px solid var(--ink)",
                transform: color === c.id ? "scale(1.15)" : "scale(1)",
                boxShadow: color === c.id ? "2px 2px 0 var(--ink)" : "none",
              }}
              aria-label={c.id}
            />
          ))}
        </div>
      </div>

      {/* Time of day */}
      <div className="mb-6">
        <label className="text-[10px] uppercase tracking-wider font-bold text-stone-500">When?</label>
        <div className="grid grid-cols-2 gap-2 mt-2">
          {TIME_BUCKETS.map(b => (
            <button
              key={b.id}
              onClick={() => setTimeOfDay(b.id)}
              className="px-3 py-2.5 rounded-xl text-sm font-bold flex items-center gap-2 transition-all"
              style={{
                background: timeOfDay === b.id ? "var(--ink)" : "var(--card-bg)",
                color: timeOfDay === b.id ? "var(--cream)" : "var(--ink)",
                border: "2.5px solid var(--ink)",
                boxShadow: timeOfDay === b.id ? "none" : "2px 2px 0 var(--ink)",
                transform: timeOfDay === b.id ? "translate(2px,2px)" : "none",
              }}
            >
              <span className="text-base">{b.icon}</span>
              {b.label}
            </button>
          ))}
        </div>
      </div>

      {/* Actions */}
      <div className="flex gap-2">
        <button
          onClick={onClose}
          className="flex-1 py-3 rounded-xl font-bold brutal-card-sm"
          style={{ background: "var(--card-bg)" }}
        >
          Cancel
        </button>
        <button
          onClick={save}
          className="flex-1 py-3 rounded-xl font-bold"
          style={{
            background: "var(--ink)",
            color: "var(--cream)",
            border: "2.5px solid var(--ink)",
            boxShadow: "3px 3px 0 var(--ink)",
          }}
        >
          {isEditing ? "Save" : "Create"}
        </button>
      </div>
    </Modal>
  );
}

// ============================================================
// MODAL SHELL
// ============================================================
function Modal({ children, onClose, title, emoji }) {
  return (
    <div className="fixed inset-0 z-40 grid place-items-end sm:place-items-center modal-backdrop" onClick={onClose}>
      <div
        className="w-full max-w-md rounded-t-3xl sm:rounded-3xl p-5 sm:m-4 max-h-[92vh] overflow-y-auto modal-pop"
        style={{ background: "var(--card-bg)", border: "3px solid var(--ink)", boxShadow: "6px 6px 0 var(--ink)" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-display text-2xl flex items-center gap-2" style={{ color: "var(--ink)" }}>
            {emoji && <span>{emoji}</span>}
            {title}
          </h3>
          <button onClick={onClose} className="w-9 h-9 grid place-items-center rounded-lg" style={{ color: "var(--ink)" }}>
            <X className="w-5 h-5" strokeWidth={2.5}/>
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

// ============================================================
// CONFIRM MODAL — replaces window.confirm (sandbox-safe)
// ============================================================
function ConfirmModal({ state, onCancel }) {
  if (!state) return null;
  const danger = !!state.danger;
  return (
    <div className="fixed inset-0 z-[60] grid place-items-center modal-backdrop p-4" onClick={onCancel}>
      <div
        className="w-full max-w-sm rounded-3xl p-5 modal-pop"
        style={{ background: "var(--card-bg)", border: "3px solid var(--ink)", boxShadow: "6px 6px 0 var(--ink)" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3 mb-3">
          <div
            className="w-10 h-10 rounded-xl grid place-items-center shrink-0"
            style={{ background: danger ? "#FFE3DE" : "#FFF4C2", border: "2.5px solid var(--ink)" }}
          >
            <AlertCircle className="w-5 h-5" strokeWidth={2.5} style={{ color: danger ? "#C73E1D" : "#1A1A1A" }}/>
          </div>
          <div className="flex-1 min-w-0 pt-1">
            <h3 className="font-display text-xl leading-tight" style={{ color: "var(--ink)" }}>
              {state.title}
            </h3>
          </div>
        </div>
        <p className="text-sm leading-snug mb-5" style={{ color: "var(--ink)", opacity: 0.8 }}>
          {state.message}
        </p>
        <div className="flex gap-2">
          <button
            onClick={onCancel}
            className="flex-1 py-3 rounded-xl font-bold text-sm"
            style={{
              background: "var(--card-bg)",
              color: "var(--ink)",
              border: "2.5px solid var(--ink)",
              boxShadow: "3px 3px 0 var(--ink)",
            }}
          >
            Cancel
          </button>
          <button
            onClick={state.onConfirm}
            className="flex-1 py-3 rounded-xl font-bold text-sm"
            style={{
              background: danger ? "#C73E1D" : "var(--ink)",
              color: danger ? "#FFFFFF" : "var(--cream)",
              border: "2.5px solid var(--ink)",
              boxShadow: "3px 3px 0 var(--ink)",
            }}
          >
            {state.confirmLabel || "Confirm"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ============================================================
// ARTICLES INBOX + READER
// ============================================================
function ArticlesModal({ articles, articlesRead, activeArticle, setActiveArticle, markRead, onClose }) {
  // If an article is currently being read, show the reader full-screen within the modal
  if (activeArticle) {
    return (
      <ArticleReader
        article={activeArticle}
        onClose={() => { markRead(activeArticle.id); setActiveArticle(null); }}
      />
    );
  }

  return (
    <Modal onClose={onClose} title="Wisdom inbox" emoji="📖">
      <p className="text-xs text-stone-500 font-medium mb-4">
        Short reads unlocked as you progress. You'll never see a notification badge unless there's something new.
      </p>
      {articles.length === 0 ? (
        <div className="text-center py-10">
          <div className="text-5xl mb-3">📭</div>
          <p className="text-sm text-stone-500">More articles unlock as you build streaks.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {articles.map(a => {
            const read = articlesRead.has(a.id);
            return (
              <button
                key={a.id}
                onClick={() => setActiveArticle(a)}
                className="w-full brutal-card-sm p-3 text-left flex items-center gap-3 transition-transform active:scale-[0.98]"
                style={{ background: read ? "var(--card-bg)" : "#FFF4C2" }}
              >
                <span className="text-2xl shrink-0">{a.icon}</span>
                <div className="flex-1 min-w-0">
                  <p className="font-display text-base leading-tight truncate" style={{ color: "var(--ink)" }}>
                    {a.title}
                  </p>
                  <p className="text-[11px] font-bold text-stone-500 truncate">
                    {a.badge}
                  </p>
                </div>
                {!read && (
                  <span
                    className="shrink-0 w-2 h-2 rounded-full"
                    style={{ background: "#FF6B5C", boxShadow: "0 0 0 2px var(--card-bg), 0 0 0 3.5px var(--ink)" }}
                  />
                )}
              </button>
            );
          })}
        </div>
      )}
    </Modal>
  );
}

function ArticleReader({ article, onClose }) {
  if (!article) return null;
  return (
    <div className="fixed inset-0 z-50 grid place-items-end sm:place-items-center modal-backdrop" onClick={onClose}>
      <div
        className="w-full max-w-md rounded-t-3xl sm:rounded-3xl p-5 sm:m-4 max-h-[92vh] overflow-y-auto modal-pop"
        style={{ background: "var(--card-bg)", border: "3px solid var(--ink)", boxShadow: "6px 6px 0 var(--ink)" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between mb-4 gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="shrink-0 w-12 h-12 rounded-2xl grid place-items-center text-2xl"
              style={{ background: "#FFF4C2", border: "2.5px solid var(--ink)" }}
            >
              {article.icon}
            </div>
            <div className="min-w-0">
              <p className="text-[10px] uppercase tracking-wider font-bold text-stone-500">{article.badge}</p>
              <h3 className="font-display text-2xl leading-tight" style={{ color: "var(--ink)" }}>
                {article.title}
              </h3>
            </div>
          </div>
          <button onClick={onClose} className="shrink-0 w-9 h-9 grid place-items-center rounded-lg" style={{ color: "var(--ink)" }}>
            <X className="w-5 h-5" strokeWidth={2.5}/>
          </button>
        </div>

        <div className="space-y-3 mb-5">
          {article.body.map((para, i) => (
            <p key={i} className="text-[15px] leading-relaxed" style={{ color: "var(--ink)" }}>
              {para}
            </p>
          ))}
        </div>

        <button
          onClick={onClose}
          className="w-full py-3 rounded-xl font-bold"
          style={{
            background: "var(--ink)",
            color: "var(--cream)",
            border: "2.5px solid var(--ink)",
            boxShadow: "3px 3px 0 var(--ink)",
          }}
        >
          Got it
        </button>
      </div>
    </div>
  );
}

// ============================================================
// SETTINGS MODAL
// ============================================================
function SettingsModal({ theme, setTheme, groupByTime, setGroupByTime, habits, setHabits, articlesRead, setArticlesRead, user, onSignOut, onClose }) {
  const exportData = () => {
    const data = {
      habits,
      theme,
      groupByTime,
      articlesRead: Array.from(articlesRead),
      exportedAt: new Date().toISOString(),
      version: "1.0",
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `habit-tracker-backup-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const importData = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    input.onchange = (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (ev) => {
        try {
          const data = JSON.parse(ev.target.result);
          if (data.habits && Array.isArray(data.habits)) {
            setHabits(data.habits);
            if (data.theme) setTheme(data.theme);
            if (typeof data.groupByTime === 'boolean') setGroupByTime(data.groupByTime);
            if (data.articlesRead && Array.isArray(data.articlesRead)) {
              setArticlesRead(new Set(data.articlesRead));
            }
            alert('Data imported successfully!');
            onClose();
          } else {
            alert('Invalid backup file format.');
          }
        } catch (err) {
          alert('Failed to import data. Make sure the file is a valid backup.');
          console.error(err);
        }
      };
      reader.readAsText(file);
    };
    input.click();
  };

  return (
    <Modal onClose={onClose} title="Settings">
      {/* Signed-in user */}
      {user && (
        <div
          className="flex items-center gap-3 p-3 rounded-2xl mb-6"
          style={{ background: "var(--muted)", border: "2px solid var(--subtle-border)" }}
        >
          {user.photoURL ? (
            <img
              src={user.photoURL}
              alt=""
              className="w-10 h-10 rounded-full shrink-0"
              style={{ border: "2.5px solid var(--ink)" }}
            />
          ) : (
            <div
              className="w-10 h-10 rounded-full grid place-items-center shrink-0 font-bold text-sm"
              style={{ background: "var(--ink)", color: "var(--cream)" }}
            >
              {user.displayName?.charAt(0) ?? "?"}
            </div>
          )}
          <div className="flex-1 min-w-0">
            <p className="font-bold text-sm truncate" style={{ color: "var(--ink)" }}>
              {user.displayName || "User"}
            </p>
            <p className="text-[11px] text-stone-500 truncate">{user.email}</p>
          </div>
          <button
            onClick={onSignOut}
            className="shrink-0 text-xs font-bold py-1.5 px-3 rounded-lg"
            style={{
              background: "var(--card-bg)",
              color: "var(--ink)",
              border: "2px solid var(--ink)",
              boxShadow: "2px 2px 0 var(--ink)",
            }}
          >
            Sign out
          </button>
        </div>
      )}

      {/* Theme picker */}
      <div className="mb-6">
        <label className="text-[10px] uppercase tracking-wider font-bold text-stone-500">Theme</label>
        <div className="grid grid-cols-3 gap-2 mt-2">
          {Object.entries(THEMES).map(([id, t]) => {
            const selected = theme === id;
            return (
              <button
                key={id}
                onClick={() => setTheme(id)}
                className="rounded-xl p-3 text-left transition-all relative"
                style={{
                  background: "var(--card-bg)",
                  color: "var(--ink)",
                  border: selected ? "3px solid var(--ink)" : "2.5px solid var(--subtle-border)",
                  boxShadow: selected ? "3px 3px 0 var(--ink)" : "none",
                }}
              >
                {/* color preview */}
                <div className="w-full h-10 rounded-md flex overflow-hidden mb-2" style={{ border: `1.5px solid ${t.ink}` }}>
                  <div className="flex-1" style={{ background: t.cream }}/>
                  <div className="w-1/3" style={{ background: t.cardBg }}/>
                  <div className="w-1/4" style={{ background: t.ink }}/>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold leading-tight">{t.label}</span>
                  {selected && (
                    <span
                      className="w-4 h-4 rounded-full grid place-items-center"
                      style={{ background: "var(--ink)", color: "var(--cream)" }}
                    >
                      <Check className="w-3 h-3" strokeWidth={4}/>
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Group by time */}
      <div className="mb-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="font-display text-base leading-tight" style={{ color: "var(--ink)" }}>Group by time of day</p>
            <p className="text-[11px] text-stone-500 leading-snug mt-0.5">Stack habits under Morning, Afternoon, Evening, Anytime sections.</p>
          </div>
          <button
            onClick={() => setGroupByTime(v => !v)}
            className="shrink-0 w-14 h-8 rounded-full p-1 transition-all"
            style={{
              background: groupByTime ? "var(--ink)" : "var(--muted)",
              border: "2px solid var(--ink)",
            }}
            aria-label="Toggle grouping"
          >
            <div
              className="w-5 h-5 rounded-full transition-transform"
              style={{
                background: groupByTime ? "var(--cream)" : "var(--ink)",
                transform: groupByTime ? "translateX(22px)" : "translateX(0)",
              }}
            />
          </button>
        </div>
      </div>

      {/* Backup & Restore */}
      <div className="mb-6">
        <label className="text-[10px] uppercase tracking-wider font-bold text-stone-500 mb-2 block">Backup & Restore</label>
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={exportData}
            className="py-2.5 rounded-xl font-bold text-sm"
            style={{
              background: "var(--card-bg)",
              color: "var(--ink)",
              border: "2.5px solid var(--ink)",
              boxShadow: "3px 3px 0 var(--ink)",
            }}
          >
            Export data
          </button>
          <button
            onClick={importData}
            className="py-2.5 rounded-xl font-bold text-sm"
            style={{
              background: "var(--card-bg)",
              color: "var(--ink)",
              border: "2.5px solid var(--ink)",
              boxShadow: "3px 3px 0 var(--ink)",
            }}
          >
            Import data
          </button>
        </div>
        <p className="text-[10px] text-stone-500 leading-snug mt-2">
          Export creates a JSON backup file. Import overwrites all current data.
        </p>
      </div>

      {/* About */}
      <div className="text-[11px] text-stone-500 leading-snug border-t pt-3" style={{ borderColor: "var(--subtle-border)" }}>
        Your data syncs across all your devices. Long-press any habit to drag-reorder. Tap a habit anywhere to open its calendar.
      </div>

      <div className="mt-5">
        <button
          onClick={onClose}
          className="w-full py-3 rounded-xl font-bold"
          style={{
            background: "var(--ink)",
            color: "var(--cream)",
            border: "2.5px solid var(--ink)",
            boxShadow: "3px 3px 0 var(--ink)",
          }}
        >
          Done
        </button>
      </div>
    </Modal>
  );
}

// ============================================================
// STYLES — Google Fonts + custom CSS
// ============================================================
function StyleBlock({ theme }) {
  const t = THEMES[theme] || THEMES.cream;
  return (
    <style>{`
      @import url('https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,600;12..96,700;12..96,800&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap');

      :root {
        --cream: ${t.cream};
        --ink: ${t.ink};
        --card-bg: ${t.cardBg};
        --muted: ${t.muted};
        --subtle-border: ${t.subtleBorder};
      }

      .font-display {
        font-family: 'Bricolage Grotesque', system-ui, sans-serif;
        font-weight: 800;
        font-variation-settings: "opsz" 96;
        letter-spacing: -0.025em;
      }
      .font-body {
        font-family: 'Plus Jakarta Sans', system-ui, sans-serif;
      }
      /* Tabular numbers everywhere they appear so digits line up */
      .font-display, .num {
        font-variant-numeric: tabular-nums;
      }

      .brutal-card {
        border: 2.5px solid var(--ink);
        border-radius: 18px;
        box-shadow: 4px 4px 0 var(--ink);
      }
      .brutal-card-sm {
        border: 2.5px solid var(--ink);
        border-radius: 14px;
        box-shadow: 2px 2px 0 var(--ink);
      }
      .brutal-shadow {
        border: 2.5px solid var(--ink);
        box-shadow: 4px 4px 0 var(--ink);
      }

      /* Grain overlay */
      .grain {
        position: fixed;
        inset: 0;
        pointer-events: none;
        opacity: 0.06;
        z-index: 1;
        mix-blend-mode: multiply;
        background-image: url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");
      }

      /* Card entrance */
      @keyframes cardEnter {
        0% { opacity: 0; transform: translateY(12px); }
        100% { opacity: 1; transform: translateY(0); }
      }
      .card-enter {
        animation: cardEnter 0.5s cubic-bezier(0.34, 1.56, 0.64, 1) backwards;
      }

      /* Check button squish */
      .check-btn:active {
        transform: scale(0.92) !important;
        transition: transform 0.08s;
      }

      /* Modal pop */
      @keyframes modalBackdrop {
        from { background: rgba(0,0,0,0); }
        to { background: rgba(0,0,0,0.4); }
      }
      .modal-backdrop {
        animation: modalBackdrop 0.2s ease forwards;
        backdrop-filter: blur(2px);
      }
      @keyframes modalPop {
        0% { opacity: 0; transform: translateY(40px) scale(0.95); }
        100% { opacity: 1; transform: translateY(0) scale(1); }
      }
      .modal-pop {
        animation: modalPop 0.35s cubic-bezier(0.34, 1.56, 0.64, 1);
      }

      /* Smooth all transitions */
      button { transition: transform 0.15s, box-shadow 0.15s, background 0.15s; }
      button:active { transform: scale(0.97); }

      /* Better mobile input */
      input { font-family: inherit; -webkit-tap-highlight-color: transparent; }
      input:focus { outline: none; }

      /* Hide scrollbars on emoji picker but keep functional */
      .max-h-40::-webkit-scrollbar { width: 4px; }
      .max-h-40::-webkit-scrollbar-thumb { background: #ccc; border-radius: 4px; }
    `}</style>
  );
}

function GrainOverlay() {
  return <div className="grain" />;
}

// ============================================================
// AUTH SCREENS
// ============================================================
function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
    </svg>
  );
}

function WelcomeScreen({ onSignIn, error }) {
  return (
    <div className="min-h-screen w-full grid place-items-center p-6" style={{ background: "#F5EFE0" }}>
      <StyleBlock theme="cream" />
      <GrainOverlay />
      <div className="w-full max-w-xs relative z-10 text-center">
        <div
          className="w-20 h-20 rounded-2xl grid place-items-center mx-auto mb-6"
          style={{ background: "#1A1A1A", border: "3px solid #1A1A1A", boxShadow: "5px 5px 0 #1A1A1A" }}
        >
          <span style={{ fontSize: "2.4rem" }}>🔥</span>
        </div>
        <h1 className="font-display text-4xl mb-2" style={{ color: "#1A1A1A" }}>
          Habit Tracker
        </h1>
        <p className="text-stone-500 text-sm leading-relaxed mb-10">
          Build habits that stick.<br />Track streaks, earn rest tokens,<br />sync across all your devices.
        </p>
        <button
          onClick={onSignIn}
          className="w-full flex items-center justify-center gap-3 py-4 rounded-2xl font-bold text-base"
          style={{
            background: "#FFFFFF",
            color: "#1A1A1A",
            border: "2.5px solid #1A1A1A",
            boxShadow: "4px 4px 0 #1A1A1A",
          }}
        >
          <GoogleIcon />
          Sign in with Google
        </button>
        {error && (
          <div
            className="mt-5 p-3 rounded-xl text-left text-xs leading-relaxed"
            style={{
              background: "#FFE3DE",
              color: "#1A1A1A",
              border: "2px solid #1A1A1A",
              boxShadow: "3px 3px 0 #1A1A1A",
              wordBreak: "break-word",
            }}
          >
            <div className="font-bold mb-1">Sign-in failed</div>
            <div style={{ fontFamily: "monospace" }}>{error}</div>
          </div>
        )}
      </div>
    </div>
  );
}

function LoadingSpinner({ theme: themeProp = "cream" }) {
  const bg = THEMES[themeProp]?.cream ?? "#F5EFE0";
  return (
    <div className="min-h-screen w-full grid place-items-center" style={{ background: bg }}>
      <StyleBlock theme={themeProp} />
      <div className="flex flex-col items-center gap-3">
        <div
          className="w-10 h-10 rounded-full border-4 animate-spin"
          style={{ borderColor: "rgba(26,26,26,0.12)", borderTopColor: "#1A1A1A" }}
        />
        <p className="text-sm font-medium" style={{ color: "rgba(26,26,26,0.45)" }}>Loading…</p>
      </div>
    </div>
  );
}
