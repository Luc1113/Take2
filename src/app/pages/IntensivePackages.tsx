import { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  Check,
  CalendarDays,
  ChevronDown,
  Clock3,
  Coffee,
  GripVertical,
  Info,
  Plus,
  RotateCcw,
  Search,
  Send,
  Share2,
  X,
} from "lucide-react";

import { Dialog, DialogClose, DialogContent, DialogTitle } from "../components/ui/dialog";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "../components/ui/hover-card";
import { blockBox, DAY_END, DAY_START, GRID_HEIGHT, TIME_STEP } from "../../lib/calendar";

const DESKTOP_TIP_KEY = "take-2-class-builder-desktop-tip-dismissed";
let desktopTipShownThisSession = false;

type Level = "Beginner" | "Intermediate" | "Advanced" | "Open";
type Day = "Monday" | "Tuesday" | "Wednesday" | "Thursday" | "Friday" | "Saturday" | "Sunday";

type CurriculumClass = {
  id: string;
  name: string;
  category: string;
  levels: Level[];
  duration: number;
  description: string;
};

type ScheduledClass = {
  classId: string;
  day: Day;
  time: number; // minutes from midnight
  levels?: Level[];
};

type ScheduledBreak = {
  id: string;
  day: Day;
  start: number; // minutes from midnight
  end: number; // minutes from midnight
  label: string;
};

type DragPayload =
  | { kind: "new"; classId: string; levels?: Level[] }
  | { kind: "move"; classId: string; fromDay: Day; fromTime: number; levels?: Level[] }
  | { kind: "break-new"; length: number }
  | { kind: "break-move"; breakId: string; length: number };

const DAYS: Day[] = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const LEVELS: (Level | "All")[] = ["All", "Beginner", "Intermediate", "Advanced", "Open"];
const LEVEL_ORDER: Level[] = ["Beginner", "Intermediate", "Advanced"];

const LEVEL_DESCRIPTIONS: Record<Level, string> = {
  Beginner: "New to the style or building foundational vocabulary and comfort with movement.",
  Intermediate: "Comfortable with fundamentals and ready to sharpen technique and complexity.",
  Advanced: "Strong technical control, ready for nuance, speed, and performance-level demands.",
  Open: "All levels welcome — the class adapts to whoever is in the room that day.",
};

const HOUR_MARKS = Array.from({ length: (DAY_END - DAY_START) / 60 + 1 }, (_, i) => DAY_START + i * 60);

function formatHourLabel(minutes: number) {
  const hour24 = Math.floor(minutes / 60);
  const period = hour24 >= 12 ? "PM" : "AM";
  const hour = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${hour} ${period}`;
}

const CURRICULUM: CurriculumClass[] = [
  {
    id: "hip-hop-foundations-101",
    name: "Foundations 101",
    category: "Hip Hop",
    levels: ["Beginner", "Intermediate"],
    duration: 60,
    description:
      "Gain the building blocks of Hip Hop and the tools to explore and train movement independently, including housing, popping, locking, and grooves.",
  },
  {
    id: "hip-hop-foundations-102",
    name: "Foundations 102",
    category: "Hip Hop",
    levels: ["Intermediate", "Advanced"],
    duration: 60,
    description:
      "Refine and expand your knowledge while sharpening technique and exploring more complex movement and grooves across housing, popping, and locking.",
  },
  {
    id: "hip-hop-combo",
    name: "Combo Class",
    category: "Hip Hop",
    levels: ["Beginner", "Intermediate", "Advanced"],
    duration: 90,
    description:
      "A choreography class designed to practice existing abilities, explore new ones, and test skills in a professional class environment.",
  },
  {
    id: "art-of-freestyle",
    name: "The Art of Freestyle",
    category: "Hip Hop",
    levels: ["Beginner", "Intermediate", "Advanced", "Open"],
    duration: 90,
    description:
      "Build comfort with the flow and structure of freestyle in a battle or cypher while making movement personal, interesting, and technically sound.",
  },
  {
    id: "contemporary-foundations-101",
    name: "Foundations 101",
    category: "Contemporary",
    levels: ["Beginner", "Intermediate"],
    duration: 60,
    description:
      "Understand basic weight changes, floorwork, and movement qualities with a focus on the body's natural flow.",
  },
  {
    id: "contemporary-foundations-102",
    name: "Foundations 102",
    category: "Contemporary",
    levels: ["Intermediate", "Advanced"],
    duration: 60,
    description:
      "Refine technical precision, deepen movement textures, and expand artistic range through faster movement phrases.",
  },
  {
    id: "contemporary-combo",
    name: "Combo Class",
    category: "Contemporary",
    levels: ["Beginner", "Intermediate", "Advanced"],
    duration: 90,
    description:
      "A choreography class designed to practice abilities, discover new approaches, and work in a professional class environment.",
  },
  {
    id: "improv-individuality-intuition",
    name: "Improv, Individuality, Intuition",
    category: "Contemporary",
    levels: ["Beginner", "Intermediate", "Advanced", "Open"],
    duration: 90,
    description:
      "Strengthen improvisational skills, trust your instincts, and discover an authentic personal voice through prompts, creative risks, and artistry.",
  },
  {
    id: "floorwork",
    name: "Floorwork",
    category: "Contemporary",
    levels: ["Beginner", "Intermediate", "Advanced", "Open"],
    duration: 60,
    description:
      "Explore grounded movement, momentum, and coordination while learning to navigate floorwork in a way that supports your individual body.",
  },
  {
    id: "rhythm-music-iq",
    name: "Rhythm & Music IQ",
    category: "Movement Quality",
    levels: ["Beginner", "Intermediate", "Advanced"],
    duration: 60,
    description:
      "Explore syncopation, suspension, rhythm, and stillness to develop expressive phrasing and intentional movement connected to the music.",
  },
  {
    id: "textures",
    name: "Textures",
    category: "Movement Quality",
    levels: ["Beginner", "Intermediate", "Advanced", "Open"],
    duration: 90,
    description:
      "Experiment with sharp, soft, pull, push, sink, float, and fluid qualities to understand how purposeful choices change movement visually.",
  },
  {
    id: "ensemble-camera-work",
    name: "Ensemble Camera Work",
    category: "Camera Work",
    levels: ["Beginner", "Intermediate", "Advanced", "Open"],
    duration: 90,
    description:
      "Train performance and mindset for the camera, adapting movement to your role within a group for the benefit of the final film.",
  },
  {
    id: "call-out-camera-work",
    name: "Call Out Camera Work",
    category: "Camera Work",
    levels: ["Beginner", "Intermediate", "Advanced"],
    duration: 90,
    description:
      "Prepare to be called out in class or on a project by making visually compelling individual choices in improv, choreography, and performance.",
  },
  {
    id: "commercial-camera-work",
    name: "Commercial Camera Work",
    category: "Camera Work",
    levels: ["Intermediate", "Advanced"],
    duration: 90,
    description:
      "Experience the pace of a commercial dance film job while strengthening decision making, on-the-fly direction, and a healthy working mindset.",
  },
  {
    id: "choreography-retention",
    name: "Choreography Retention",
    category: "Art of Taking Class",
    levels: ["Beginner", "Intermediate", "Advanced"],
    duration: 90,
    description:
      "Learn reliable methods for becoming self-sufficient in picking up choreography and its details faster.",
  },
  {
    id: "class-etiquette-mindset",
    name: "Class Etiquette & Mindset",
    category: "Art of Taking Class",
    levels: ["Beginner", "Intermediate", "Advanced", "Open"],
    duration: 60,
    description:
      "Practice class behavior in a low-stakes environment and learn mindsets that help you recenter, refocus, and sustain mental energy.",
  },
  {
    id: "tips-for-being-seen",
    name: "Tips for Being Seen",
    category: "Art of Taking Class",
    levels: ["Beginner", "Intermediate", "Advanced"],
    duration: 60,
    description:
      "Break down how to stand out in class, conventions, and auditions through stronger dance choices and thoughtful class interactions.",
  },
  {
    id: "resilience-confidence",
    name: "Resilience & Confidence",
    category: "Mindfulness",
    levels: ["Beginner", "Intermediate", "Advanced", "Open"],
    duration: 60,
    description:
      "Use conscious, present-focused approaches to adapt to new ideas, build a healthier relationship with the mirror, and trust your skills.",
  },
  {
    id: "emotional-dynamics",
    name: "Emotional Dynamics",
    category: "Mindfulness",
    levels: ["Beginner", "Intermediate", "Advanced", "Open"],
    duration: 60,
    description:
      "Translate emotions and human gestures into physical choices while exploring how energy and facial expression shape performance.",
  },
  {
    id: "stories-in-motion",
    name: "Stories In Motion",
    category: "Mindfulness",
    levels: ["Beginner", "Intermediate", "Advanced", "Open"],
    duration: 60,
    description:
      "Places dancers in an environment where they portray all types of narratives through their movement. Designed to explore facial expressions and acting to create clearer visions for an audience.",
  },
  {
    id: "fusion-combo",
    name: "Combo Class",
    category: "Fusion",
    levels: ["Beginner", "Intermediate", "Advanced"],
    duration: 90,
    description:
      "Choreography class that can be used to practice abilities, explore new ones, and test skills in a professional class environment.",
  },
  {
    id: "general-qa",
    name: "General Q&A",
    category: "Seminar",
    levels: ["Beginner", "Intermediate", "Advanced", "Open"],
    duration: 45,
    description: "Bring questions on any topic and take part in a guided open discussion with Take 2 faculty.",
  },
  {
    id: "resume-headshot",
    name: "Resume & Headshot Building",
    category: "Seminar",
    levels: ["Beginner", "Intermediate", "Advanced", "Open"],
    duration: 45,
    description:
      "Learn how to structure and present professional materials, adapt them for an audition or job, and receive quick personal feedback.",
  },
  {
    id: "social-media-marketing",
    name: "Social Media & Marketing",
    category: "Seminar",
    levels: ["Beginner", "Intermediate", "Advanced", "Open"],
    duration: 45,
    description: "Build a professional social presence and learn how to market yourself or your child safely and effectively.",
  },
  {
    id: "job-market-industry",
    name: "Job Market & Industry",
    category: "Seminar",
    levels: ["Beginner", "Intermediate", "Advanced", "Open"],
    duration: 45,
    description:
      "Discuss today's dance job market, the range of career opportunities, breaking into the industry, and sustaining a professional career.",
  },
  {
    id: "keeping-passion-alive",
    name: "Keeping the Fun & Passion Alive",
    category: "Seminar",
    levels: ["Beginner", "Intermediate", "Advanced", "Open"],
    duration: 45,
    description: "Share stories and practical mindsets for keeping dance joyful, meaningful, and sustainable over time.",
  },
  {
    id: "overcoming-adversity",
    name: "Overcoming Adversity & Roadblocks",
    category: "Seminar",
    levels: ["Beginner", "Intermediate", "Advanced", "Open"],
    duration: 45,
    description: "Talk through real concerns and leave with useful tools for navigating current challenges in dance.",
  },
  {
    id: "goal-setting",
    name: "Goal Setting & Achieving",
    category: "Seminar",
    levels: ["Beginner", "Intermediate", "Advanced", "Open"],
    duration: 45,
    description: "Explore different goal-setting methods and learn how to turn early progress into continued success.",
  },
];

const CATEGORY_COLORS: Record<string, string> = {
  "Hip Hop": "bg-red-600",
  Contemporary: "bg-violet-500",
  "Movement Quality": "bg-amber-500",
  "Camera Work": "bg-cyan-500",
  "Art of Taking Class": "bg-emerald-500",
  Mindfulness: "bg-pink-500",
  Seminar: "bg-blue-500",
  Fusion: "bg-teal-500",
};

const CONSULTATION_EMAIL = "connect@take2company.com";

function formatTime(minutes: number) {
  const hour24 = Math.floor(minutes / 60);
  const mins = minutes % 60;
  const period = hour24 >= 12 ? "PM" : "AM";
  const hour = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${hour}:${String(mins).padStart(2, "0")} ${period}`;
}

export function IntensivePackages() {
  const [level, setLevel] = useState<Level | "All">("All");
  const [category, setCategory] = useState("All");
  const [query, setQuery] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [schedulingId, setSchedulingId] = useState<string | null>(null);
  const [selectedDay, setSelectedDay] = useState<Day>("Monday");
  const [selectedTime, setSelectedTime] = useState(DAY_START + 60);
  const [selectedClassLevels, setSelectedClassLevels] = useState<Level[]>([]);
  const [schedule, setSchedule] = useState<ScheduledClass[]>([]);
  const [breaks, setBreaks] = useState<ScheduledBreak[]>([]);
  const [editingBreakId, setEditingBreakId] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [hasLoaded, setHasLoaded] = useState(false);
  const [showLevelInfo, setShowLevelInfo] = useState(false);
  const [dragOverDay, setDragOverDay] = useState<Day | null>(null);
  const [dragOverTime, setDragOverTime] = useState<number | null>(null);
  const [dragPayload, setDragPayload] = useState<DragPayload | null>(null);
  const [dragPos, setDragPos] = useState<{ x: number; y: number } | null>(null);
  const [detailKey, setDetailKey] = useState<string | null>(null);
  const [showDesktopTip, setShowDesktopTip] = useState(false);
  const [mobileView, setMobileView] = useState<"explore" | "week">("explore");
  const [mobileDay, setMobileDay] = useState<Day>("Monday");
  const [mobileSheet, setMobileSheet] = useState<"class" | "break" | null>(null);

  useEffect(() => {
    const mobile = window.matchMedia("(max-width: 1279px) and (pointer: coarse)");
    const checkDesktopTip = () => {
      if (!mobile.matches) {
        setShowDesktopTip(false);
        return;
      }
      if (desktopTipShownThisSession) return;
      try {
        if (window.localStorage.getItem(DESKTOP_TIP_KEY)) return;
      } catch {
        // Remember for this session when browser storage is unavailable.
      }
      setShowDesktopTip(true);
    };
    checkDesktopTip();
    mobile.addEventListener("change", checkDesktopTip);
    return () => mobile.removeEventListener("change", checkDesktopTip);
  }, []);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("take-2-intensive-plan");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed?.schedule) setSchedule(parsed.schedule);
        if (parsed?.breaks) setBreaks(parsed.breaks);
      }
    } catch {
      // A private browser session may block local storage; the planner still works in memory.
    }
    setHasLoaded(true);
  }, []);

  useEffect(() => {
    if (!hasLoaded) return;
    try {
      window.localStorage.setItem("take-2-intensive-plan", JSON.stringify({ schedule, breaks }));
    } catch {
      // Keep the current in-memory schedule when storage is unavailable.
    }
  }, [schedule, breaks, hasLoaded]);

  const handleDesktopTipChange = (open: boolean) => {
    setShowDesktopTip(open);
    if (!open) {
      desktopTipShownThisSession = true;
      try {
        window.localStorage.setItem(DESKTOP_TIP_KEY, "true");
      } catch {
        // Remember dismissal in memory when browser storage is unavailable.
      }
    }
  };

  const categories = useMemo(
    () => ["All", ...Array.from(new Set(CURRICULUM.map((item) => item.category)))],
    [],
  );

  const filteredClasses = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return CURRICULUM.filter((item) => {
      const matchesLevel = level === "All" || item.levels.includes(level);
      const matchesCategory = category === "All" || item.category === category;
      const matchesQuery =
        !normalizedQuery ||
        item.name.toLowerCase().includes(normalizedQuery) ||
        item.category.toLowerCase().includes(normalizedQuery) ||
        item.description.toLowerCase().includes(normalizedQuery);
      return matchesLevel && matchesCategory && matchesQuery;
    });
  }, [category, level, query]);

  const totalMinutes = schedule.reduce((total, item) => {
    return total + (CURRICULUM.find((course) => course.id === item.classId)?.duration ?? 0);
  }, 0);

  const mobileCourse = schedulingId ? CURRICULUM.find((entry) => entry.id === schedulingId) : undefined;
  const mobileDayEntries = useMemo(
    () => [
      ...schedule
        .filter((item) => item.day === mobileDay)
        .map((item) => ({ kind: "class" as const, time: item.time, item })),
      ...breaks
        .filter((item) => item.day === mobileDay)
        .map((item) => ({ kind: "break" as const, time: item.start, item })),
    ].sort((a, b) => a.time - b.time),
    [breaks, mobileDay, schedule],
  );

  const addClass = (classId: string) => {
    const course = CURRICULUM.find((entry) => entry.id === classId);
    if (course && hasOverlap(selectedDay, selectedTime, course.duration)) {
      flashNotice("That time overlaps another class or break — pick a different slot.");
      return;
    }
    setSchedule((current) => [
      ...current,
      { classId, day: selectedDay, time: selectedTime, levels: selectedClassLevels },
    ]);
    setSchedulingId(null);
    setSelectedClassLevels([]);
    setMobileSheet(null);
    setMobileDay(selectedDay);
    setMobileView("week");
    flashNotice("Class added to your intensive.");
  };

  const addMobileBreak = () => {
    if (hasOverlap(selectedDay, selectedTime, DEFAULT_BREAK_LENGTH)) {
      flashNotice("That time overlaps another class or break — pick a different slot.");
      return;
    }
    setBreaks((current) => [
      ...current,
      {
        id: `break-${Date.now()}`,
        day: selectedDay,
        start: selectedTime,
        end: selectedTime + DEFAULT_BREAK_LENGTH,
        label: "Break",
      },
    ]);
    setMobileSheet(null);
    setMobileDay(selectedDay);
    setMobileView("week");
    flashNotice("Break added to your intensive.");
  };

  // Levels can only be combined when they're adjacent on the skill ladder
  // (Beginner+Intermediate, Intermediate+Advanced, or all three) — never
  // Beginner+Advanced with Intermediate skipped. Open is always solo.
  const toggleClassLevel = (lvl: Level) => {
    if (lvl === "Open") {
      setSelectedClassLevels((current) => (current.length === 1 && current[0] === "Open" ? [] : ["Open"]));
      return;
    }
    setSelectedClassLevels((current) => {
      const base = current.includes("Open") ? [] : current;
      const next = base.includes(lvl) ? base.filter((item) => item !== lvl) : [...base, lvl];
      if (!next.length) return next;
      const indices = next.map((item) => LEVEL_ORDER.indexOf(item)).sort((a, b) => a - b);
      const isContiguous = indices.every((idx, i) => i === 0 || idx === indices[i - 1] + 1);
      return isContiguous ? next : base;
    });
  };

  const removeClass = (classId: string, day: Day, time: number) => {
    setSchedule((current) => current.filter((item) => !(item.classId === classId && item.day === day && item.time === time)));
  };

  const DEFAULT_BREAK_LENGTH = 30;

  const flashNotice = (text: string) => {
    setNotice(text);
    window.setTimeout(() => setNotice(""), 2400);
  };

  const dragKeyOf = (payload: DragPayload | null) => {
    if (!payload) return null;
    if (payload.kind === "new") return payload.classId;
    if (payload.kind === "move") return `${payload.classId}-${payload.fromDay}-${payload.fromTime}`;
    if (payload.kind === "break-new") return "break-source";
    return payload.breakId;
  };
  const draggingKey = dragKeyOf(dragPayload);

  // Combined, time-sorted entries for a day, used to figure out where a dragged
  // item should land and what time it should take on when the order changes.
  const getDayEntries = (day: Day) => {
    const classEntries = schedule
      .filter((item) => item.day === day)
      .map((item) => {
        const course = CURRICULUM.find((c) => c.id === item.classId);
        return { key: `class-${item.classId}-${item.day}-${item.time}`, time: item.time, end: item.time + (course?.duration ?? 0) };
      });
    const breakEntries = breaks
      .filter((item) => item.day === day)
      .map((item) => ({ key: `break-${item.id}`, time: item.start, end: item.end }));
    return [...classEntries, ...breakEntries].sort((a, b) => a.time - b.time);
  };

  const snap = (value: number) => Math.round(value / TIME_STEP) * TIME_STEP;

  // Guards against double-booking: true if [start, start+duration) would
  // overlap any existing class or break on that day.
  const hasOverlap = (day: Day, start: number, duration: number, excludeKey?: string) => {
    const end = start + duration;
    return getDayEntries(day).some((entry) => entry.key !== excludeKey && start < entry.end && end > entry.time);
  };

  const durationOf = (payload: DragPayload) => {
    if (payload.kind === "break-new" || payload.kind === "break-move") return payload.length ?? DEFAULT_BREAK_LENGTH;
    const course = CURRICULUM.find((entry) => entry.id === payload.classId);
    return course?.duration ?? 60;
  };

  const excludeKeyOf = (payload: DragPayload) => {
    if (payload.kind === "move") return `class-${payload.classId}-${payload.fromDay}-${payload.fromTime}`;
    if (payload.kind === "break-move") return `break-${payload.breakId}`;
    return undefined;
  };

  // Google Calendar-style hit test: reads the cursor's continuous position over
  // a day column and turns it directly into a clock time, snapped to the grid —
  // rather than guessing an insertion slot among existing cards. Pointer events
  // (not the HTML5 drag-and-drop API) mean this works the same on every browser
  // and on touch, where native drag-and-drop isn't supported at all.
  const hitTest = (x: number, y: number, duration: number): { day: Day; time: number } | null => {
    const el = document.elementFromPoint(x, y) as HTMLElement | null;
    const col = el?.closest("[data-day-col]") as HTMLElement | null;
    if (!col) return null;
    const day = col.dataset.dayCol as Day;
    const rect = col.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (y - rect.top) / rect.height));
    const raw = DAY_START + ratio * (DAY_END - DAY_START);
    const time = Math.min(DAY_END - duration, Math.max(DAY_START, snap(raw)));
    return { day, time };
  };

  const applyDrop = (day: Day, time: number, payload: DragPayload) => {
    const duration = durationOf(payload);
    const excludeKey = excludeKeyOf(payload);
    if (hasOverlap(day, time, duration, excludeKey)) {
      flashNotice("No room there — try a different spot.");
      return;
    }

    if (payload.kind === "break-new" || payload.kind === "break-move") {
      if (payload.kind === "break-move") {
        setBreaks((current) =>
          current.map((item) => (item.id === payload.breakId ? { ...item, day, start: time, end: time + duration } : item)),
        );
        flashNotice("Break moved.");
      } else {
        setBreaks((current) => [
          ...current,
          { id: `break-${Date.now()}`, day, start: time, end: time + duration, label: "Break" },
        ]);
        flashNotice("Break added — click it to adjust the length.");
      }
      return;
    }

    const course = CURRICULUM.find((entry) => entry.id === payload.classId);
    if (!course) return;

    if (payload.kind === "move") {
      setSchedule((current) =>
        current.map((item) =>
          item.classId === payload.classId && item.day === payload.fromDay && item.time === payload.fromTime
            ? { ...item, day, time }
            : item,
        ),
      );
      flashNotice("Class moved.");
    } else {
      setSchedule((current) => [...current, { classId: payload.classId, day, time, levels: payload.levels ?? [course.levels[0]] }]);
      flashNotice("Class placed — drag it again anytime to adjust.");
    }
  };

  // Starts a custom pointer-driven drag from anywhere on a card. This replaces
  // the native HTML5 drag-and-drop API (which desktop Safari handles
  // inconsistently and mobile browsers largely ignore), so dragging behaves the
  // same on every browser and works with touch as well as a mouse. A small
  // movement threshold keeps ordinary taps/clicks (expand, edit, remove)
  // working as normal.
  const beginDrag = (event: React.PointerEvent, payload: DragPayload) => {
    if (event.button !== undefined && event.button !== 0) return;
    const startX = event.clientX;
    const startY = event.clientY;
    const duration = durationOf(payload);
    let dragging = false;

    const onMove = (moveEvent: PointerEvent) => {
      if (!dragging) {
        if (Math.hypot(moveEvent.clientX - startX, moveEvent.clientY - startY) < 6) return;
        dragging = true;
        setDragPayload(payload);
      }
      moveEvent.preventDefault();
      setDragPos({ x: moveEvent.clientX, y: moveEvent.clientY });
      const hit = hitTest(moveEvent.clientX, moveEvent.clientY, duration);
      setDragOverDay(hit?.day ?? null);
      setDragOverTime(hit?.time ?? null);
    };

    const cleanup = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
      setDragPayload(null);
      setDragPos(null);
      setDragOverDay(null);
      setDragOverTime(null);
    };

    const onUp = (upEvent: PointerEvent) => {
      if (dragging) {
        const hit = hitTest(upEvent.clientX, upEvent.clientY, duration);
        if (hit) applyDrop(hit.day, hit.time, payload);
      }
      cleanup();
    };

    const onCancel = () => cleanup();

    window.addEventListener("pointermove", onMove, { passive: false });
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);
  };

  const updateBreak = (id: string, patch: Partial<ScheduledBreak>) => {
    setBreaks((current) => current.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  };

  const removeBreak = (id: string) => {
    setBreaks((current) => current.filter((item) => item.id !== id));
    if (editingBreakId === id) setEditingBreakId(null);
  };

  const buildPlanText = () => {
    const lines = DAYS.flatMap((day) => {
      const dayItems = [
        ...schedule
          .filter((item) => item.day === day)
          .map((item) => {
            const course = CURRICULUM.find((entry) => entry.id === item.classId);
            return {
              time: item.time,
              text: `- ${formatTime(item.time)}: ${course?.name} (${course?.category}, ${course?.duration} min)${item.levels?.length ? ` [${item.levels.join("/")}]` : ""}`,
            };
          }),
        ...breaks
          .filter((item) => item.day === day)
          .map((item) => ({
            time: item.start,
            text: `- ${formatTime(item.start)}–${formatTime(item.end)}: ${item.label}`,
          })),
      ].sort((a, b) => a.time - b.time);
      if (!dayItems.length) return [];
      return [day, ...dayItems.map((item) => item.text), ""];
    });

    return [
      "My Take 2 Intensive Plan",
      "",
      ...lines,
      `Total training time: ${Math.floor(totalMinutes / 60)}h ${totalMinutes % 60}m`,
      "",
      "All times, levels, and details are just a starting point — happy to talk through and adjust anything together.",
    ].join("\n");
  };

  const sendForConsultation = () => {
    const text = buildPlanText();
    window.location.href = `mailto:${CONSULTATION_EMAIL}?subject=${encodeURIComponent("Take 2 intensive consultation")}&body=${encodeURIComponent(text)}`;
  };

  const exportPlan = async () => {
    const text = buildPlanText();
    if (navigator.share) {
      try {
        await navigator.share({ title: "My Take 2 Intensive Plan", text });
        return;
      } catch (error) {
        if ((error as Error).name === "AbortError") return;
      }
    }
    window.location.href = `mailto:?subject=${encodeURIComponent("My Take 2 intensive plan")}&body=${encodeURIComponent(text)}`;
  };

  return (
    <div className="min-h-screen bg-black text-white">
      <Dialog open={showDesktopTip} onOpenChange={handleDesktopTipChange}>
        <DialogContent aria-describedby={undefined} className="max-w-sm border-white/15 bg-[#111] text-white sm:max-w-sm">
          <DialogTitle className="pr-6 font-['Oswald'] text-2xl leading-snug">
            class builder is better on desktop!
          </DialogTitle>
          <DialogClose asChild>
            <button type="button" className="mt-2 h-11 rounded bg-red-600 px-5 font-['Oswald'] text-sm uppercase tracking-wider text-white transition hover:bg-red-700">
              Got it
            </button>
          </DialogClose>
        </DialogContent>
      </Dialog>

      <section className="relative hidden overflow-hidden border-b border-white/10 px-5 py-12 sm:px-6 md:py-16 xl:block">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_82%_20%,rgba(220,38,38,0.16),transparent_27%),linear-gradient(135deg,#090909_0%,#000_58%,#130303_100%)]" />
        <div className="absolute -right-24 -top-28 h-96 w-96 rounded-full border border-red-600/10" />
        <div className="absolute -right-8 -top-12 h-64 w-64 rounded-full border border-red-600/10" />
        <div className="relative mx-auto max-w-[1400px]">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="grid gap-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(340px,0.85fr)] lg:items-end lg:gap-16"
          >
            <div>
              <h1 className="font-['Bebas_Neue'] text-6xl leading-[0.9] tracking-wide sm:text-7xl md:text-8xl">
                Build Your <span className="text-red-600">Experience</span>
              </h1>
            </div>
            <div className="border-l border-white/10 pl-6 lg:pb-1 lg:pl-8">
              <p className="max-w-xl text-base leading-7 text-white/60">
                Explore the Take 2 curriculum, find classes for your level, and shape a focused week of training that is entirely your own.
              </p>
            </div>
          </motion.div>
        </div>
      </section>

      <section className="min-h-[calc(100dvh-7rem)] px-4 pb-28 pt-7 xl:hidden">
        {mobileView === "explore" ? (
          <div className="mx-auto max-w-lg">
            <h1 className="font-['Bebas_Neue'] text-6xl leading-[0.86] tracking-wide">Choose Your<br />Training</h1>
            <p className="mt-4 text-xs text-white/50"><strong className="text-white/80">{filteredClasses.length}</strong> classes found</p>

            <label className="relative mt-5 block">
              <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/35" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search by class, style, or skill..."
                className="h-12 w-full rounded-md border border-white/15 bg-[#090909] pl-10 pr-4 text-sm text-white outline-none placeholder:text-white/30 focus:border-red-600"
              />
            </label>

            <div className="mt-3 flex gap-2 overflow-x-auto pb-2 [scrollbar-width:none]">
              {LEVELS.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setLevel(item)}
                  className={`shrink-0 rounded px-3 py-2 text-[10px] font-semibold uppercase tracking-wider transition active:scale-[0.98] ${level === item ? "bg-red-600 text-white" : "border border-white/15 bg-[#090909] text-white/55"}`}
                >
                  {item}
                </button>
              ))}
            </div>

            <label className="mt-2 block text-[10px] font-semibold uppercase tracking-[0.18em] text-white/35">
              Training focus
              <select value={category} onChange={(event) => setCategory(event.target.value)} className="mt-2 h-11 w-full rounded border border-white/15 bg-[#090909] px-3 text-sm normal-case tracking-normal text-white outline-none focus:border-red-600">
                {categories.map((item) => <option key={item}>{item}</option>)}
              </select>
            </label>

            <div className="mt-5 space-y-2.5">
              {filteredClasses.map((course) => {
                const isScheduled = schedule.some((item) => item.classId === course.id);
                return (
                  <article key={course.id} className="grid min-h-32 grid-cols-[minmax(0,1fr)_36px] gap-3 rounded-lg border border-white/15 bg-[linear-gradient(115deg,#111,#080808)] p-2.5">
                    <div className="min-w-0 py-1">
                      <p className="truncate text-[9px] font-bold uppercase tracking-[0.16em] text-red-400">{course.category}</p>
                      <h2 className="mt-1 font-['Oswald'] text-xl leading-tight text-white">{course.name}</h2>
                      <p className="mt-1.5 flex items-center gap-1 text-[9px] text-white/45"><Clock3 className="h-3 w-3" /> {course.duration} min · {course.levels.join(" / ")}</p>
                      <p className="mt-2 line-clamp-2 text-[10px] leading-4 text-white/45">{course.description}</p>
                    </div>
                    <button
                      type="button"
                      aria-label={`Add ${course.name} to your week`}
                      onClick={() => {
                        setSchedulingId(course.id);
                        setSelectedClassLevels([course.levels[0]]);
                        setSelectedDay(mobileDay);
                        setMobileSheet("class");
                      }}
                      className={`mt-1 grid h-8 w-8 place-items-center rounded-full border transition active:scale-95 ${isScheduled ? "border-emerald-500/70 text-emerald-400" : "border-red-500 text-white"}`}
                    >
                      {isScheduled ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                    </button>
                  </article>
                );
              })}
              {!filteredClasses.length && <p className="border border-dashed border-white/15 px-5 py-12 text-center text-sm text-white/45">No classes match those filters.</p>}
            </div>
          </div>
        ) : (
          <div className="mx-auto max-w-lg">
            <div className="flex items-end justify-between gap-4">
              <div>
                <h1 className="mt-1 font-['Bebas_Neue'] text-6xl leading-none tracking-wide">Your Week</h1>
                <p className="mt-2 text-xs text-white/45">Tap a day to view and edit.</p>
              </div>
              {(schedule.length > 0 || breaks.length > 0) && <button type="button" onClick={() => { setSchedule([]); setBreaks([]); }} className="mb-1 text-[10px] uppercase tracking-wider text-red-400">Clear all</button>}
            </div>

            <div className="mt-5 grid grid-cols-7 gap-1">
              {DAYS.map((day) => {
                const count = schedule.filter((item) => item.day === day).length;
                return <button key={day} type="button" onClick={() => setMobileDay(day)} className={`border-b px-0.5 py-2 text-center text-[9px] uppercase leading-4 transition ${mobileDay === day ? "border-red-500 text-white" : "border-white/10 text-white/40"}`}><span>{day.slice(0, 3)}</span><br /><strong className="font-medium">{count}</strong></button>;
              })}
            </div>

            <h2 className="mt-7 font-['Oswald'] text-xl uppercase tracking-wide">{mobileDay}</h2>
            <div className="mt-3 space-y-2.5">
              {mobileDayEntries.map((entry) => {
                if (entry.kind === "break") return (
                  <article key={entry.item.id} className="relative rounded border border-amber-500/30 border-l-4 border-l-amber-500 bg-amber-500/10 px-4 py-3">
                    <p className="text-[10px] text-amber-300/80">{formatTime(entry.item.start)} – {formatTime(entry.item.end)}</p>
                    <h3 className="mt-1 font-['Oswald'] text-lg">{entry.item.label}</h3>
                    <button type="button" aria-label="Remove break" onClick={() => removeBreak(entry.item.id)} className="absolute right-2 top-2 p-2 text-white/35"><X className="h-4 w-4" /></button>
                  </article>
                );
                const course = CURRICULUM.find((item) => item.id === entry.item.classId);
                if (!course) return null;
                return (
                  <article key={`${entry.item.classId}-${entry.item.time}`} className="relative overflow-hidden rounded border border-white/10 bg-[#120d0f] px-4 py-3">
                    <span className={`absolute inset-y-0 left-0 w-1 ${CATEGORY_COLORS[course.category]}`} />
                    <p className="text-[10px] text-white/45">{formatTime(entry.item.time)} – {formatTime(entry.item.time + course.duration)}</p>
                    <h3 className="mt-1 font-['Oswald'] text-xl">{course.name}</h3>
                    <p className="mt-1 text-[9px] uppercase tracking-wider text-red-400">{course.category}{entry.item.levels?.length ? ` · ${entry.item.levels.join(" / ")}` : ""}</p>
                    <button type="button" aria-label={`Remove ${course.name}`} onClick={() => removeClass(entry.item.classId, entry.item.day, entry.item.time)} className="absolute right-2 top-2 p-2 text-white/35"><X className="h-4 w-4" /></button>
                  </article>
                );
              })}
              {!mobileDayEntries.length && <p className="rounded border border-dashed border-white/15 px-5 py-10 text-center text-sm text-white/35">Nothing scheduled for {mobileDay} yet.</p>}
            </div>

            <div className="mt-6 grid gap-2.5">
              <button type="button" onClick={() => setMobileView("explore")} className="h-12 border border-white/20 text-xs font-semibold uppercase tracking-wider text-white transition active:scale-[0.99]"><Plus className="mr-2 inline h-4 w-4" />Add class</button>
              <button type="button" onClick={() => { setSelectedDay(mobileDay); setMobileSheet("break"); }} className="h-12 border border-amber-500/40 text-xs font-semibold uppercase tracking-wider text-amber-300 transition active:scale-[0.99]"><Coffee className="mr-2 inline h-4 w-4" />Add break</button>
              <button type="button" disabled={!schedule.length} onClick={sendForConsultation} className="h-12 bg-red-600 text-xs font-bold uppercase tracking-wider text-white disabled:bg-white/10 disabled:text-white/25">Send for consultation <Send className="ml-2 inline h-4 w-4" /></button>
              <button type="button" disabled={!schedule.length} onClick={exportPlan} className="h-12 border border-white/15 text-xs font-semibold uppercase tracking-wider text-white/80 disabled:text-white/20"><Share2 className="mr-2 inline h-4 w-4" />Export schedule</button>
            </div>
          </div>
        )}
      </section>

      <nav aria-label="Schedule views" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-2 border-t border-white/15 bg-[#080808]/95 px-5 pb-[calc(0.6rem+env(safe-area-inset-bottom))] pt-2.5 backdrop-blur xl:hidden">
        <button type="button" onClick={() => setMobileView("explore")} className={`flex flex-col items-center gap-1 text-[10px] ${mobileView === "explore" ? "text-red-500" : "text-white/35"}`}><Search className="h-5 w-5" />Explore</button>
        <button type="button" onClick={() => setMobileView("week")} className={`flex flex-col items-center gap-1 text-[10px] ${mobileView === "week" ? "text-red-500" : "text-white/35"}`}><CalendarDays className="h-5 w-5" />My Week</button>
      </nav>

      <AnimatePresence>
        {mobileSheet && (
          <>
            <motion.button aria-label="Close scheduling panel" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setMobileSheet(null)} className="fixed inset-0 z-40 bg-black/70 xl:hidden" />
            <motion.section role="dialog" aria-modal="true" aria-label={mobileSheet === "class" ? "Add class to your week" : "Add break to your week"} initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }} transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }} className="fixed inset-x-0 bottom-0 z-50 mx-auto max-w-lg rounded-t-2xl border border-white/20 bg-[#111] px-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-5 shadow-2xl xl:hidden">
              <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-white/20" />
              <button type="button" aria-label="Close" onClick={() => setMobileSheet(null)} className="absolute right-3 top-3 p-2 text-white/50"><X className="h-5 w-5" /></button>
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-red-400">{mobileSheet === "class" ? mobileCourse?.category : "Schedule break"}</p>
              <h2 className="mt-1 font-['Oswald'] text-3xl leading-tight">{mobileSheet === "class" ? mobileCourse?.name : "Add a Break"}</h2>
              <p className="mt-1 text-xs text-white/45">Add to your week</p>

              <div className="mt-5 grid grid-cols-7 gap-1">
                {DAYS.map((day) => <button key={day} type="button" onClick={() => setSelectedDay(day)} className={`rounded border px-0.5 py-2 text-[9px] uppercase ${selectedDay === day ? "border-red-600 bg-red-600 text-white" : "border-white/15 bg-[#090909] text-white/45"}`}>{day.slice(0, 3)}</button>)}
              </div>

              {mobileSheet === "class" && mobileCourse && (
                <div className="mt-4">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-white/40">Levels</p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {mobileCourse.levels.map((lvl) => <button key={lvl} type="button" onClick={() => toggleClassLevel(lvl)} className={`rounded border px-2.5 py-2 text-[9px] font-semibold uppercase tracking-wider ${selectedClassLevels.includes(lvl) ? "border-red-600 bg-red-600" : "border-white/15 bg-[#090909] text-white/50"}`}>{lvl}</button>)}
                  </div>
                </div>
              )}

              <label className="mt-4 block text-[10px] font-semibold uppercase tracking-wider text-white/40">
                Start time
                <select value={selectedTime} onChange={(event) => setSelectedTime(Number(event.target.value))} className="mt-2 h-12 w-full rounded border border-white/20 bg-[#090909] px-3 text-sm normal-case tracking-normal text-white outline-none focus:border-red-600">
                  {Array.from({ length: ((DAY_END - DAY_START) / TIME_STEP) + 1 }, (_, index) => DAY_START + index * TIME_STEP)
                    .filter((time) => time + (mobileSheet === "class" ? mobileCourse?.duration ?? 60 : DEFAULT_BREAK_LENGTH) <= DAY_END)
                    .map((time) => <option key={time} value={time}>{formatTime(time)}</option>)}
                </select>
              </label>
              <button type="button" onClick={() => mobileSheet === "class" && mobileCourse ? addClass(mobileCourse.id) : addMobileBreak()} className="mt-5 h-13 w-full bg-red-600 px-4 py-4 text-xs font-bold uppercase tracking-wider text-white transition active:scale-[0.99]">Add to week →</button>
            </motion.section>
          </>
        )}
      </AnimatePresence>

      <section className="hidden px-4 py-8 sm:px-6 md:py-10 xl:block">
        <div className="mx-auto max-w-[1400px]">
          <div className="mb-8 grid gap-5 border border-white/10 bg-[#080808] p-4 shadow-[0_16px_60px_rgba(0,0,0,0.28)] md:grid-cols-[minmax(260px,1fr)_200px] md:p-5 xl:grid-cols-[minmax(300px,1fr)_190px_auto] xl:items-end">
            <div className="min-w-0">
              <label htmlFor="curriculum-search" className="mb-2 block text-[10px] font-semibold uppercase tracking-[0.22em] text-white/40">
                Search curriculum
              </label>
              <div className="relative">
                <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/30" />
                <input
                  id="curriculum-search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search by class, style, or skill..."
                  className="h-11 w-full border border-white/12 bg-black pl-10 pr-4 text-sm text-white outline-none transition placeholder:text-white/25 focus:border-red-600"
                />
              </div>
            </div>
            <label className="block text-[10px] font-semibold uppercase tracking-[0.22em] text-white/40">
              Training focus
              <select
                value={category}
                onChange={(event) => setCategory(event.target.value)}
                className="mt-2 h-11 w-full border border-white/12 bg-black px-3 text-sm normal-case tracking-normal text-white outline-none focus:border-red-600"
              >
                {categories.map((item) => <option key={item}>{item}</option>)}
              </select>
            </label>
            <div className="relative">
              <p className="mb-2 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.22em] text-white/40">
                Level
                <button
                  type="button"
                  onClick={() => setShowLevelInfo((current) => !current)}
                  aria-label="What do the levels mean?"
                  className="text-red-600 transition hover:text-red-400"
                >
                  <Info className="h-4 w-4" />
                </button>
              </p>
              <div className="flex flex-wrap gap-1.5">
              {LEVELS.map((item) => (
                <button
                  key={item}
                  onClick={() => setLevel(item)}
                  className={`h-11 border px-3 text-[11px] font-semibold uppercase tracking-wider transition ${
                    level === item
                      ? "border-red-600 bg-red-600 text-white"
                      : "border-white/15 bg-black text-white/60 hover:border-white/35 hover:text-white"
                  }`}
                >
                  {item}
                </button>
              ))}
              </div>
              <AnimatePresence>
                {showLevelInfo && (
                  <motion.div
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    className="absolute right-0 top-full z-20 mt-2 w-72 border border-white/15 bg-[#0a0a0a] p-4 shadow-[0_16px_60px_rgba(0,0,0,0.5)]"
                  >
                    <dl className="space-y-3">
                      {(Object.keys(LEVEL_DESCRIPTIONS) as Level[]).map((lvl) => (
                        <div key={lvl}>
                          <dt className="text-[10px] font-semibold uppercase tracking-wider text-red-400">{lvl}</dt>
                          <dd className="mt-1 text-xs leading-5 text-white/60">{LEVEL_DESCRIPTIONS[lvl]}</dd>
                        </div>
                      ))}
                    </dl>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>

          <div className="grid gap-8 xl:grid-cols-[minmax(0,0.95fr)_minmax(560px,1.05fr)] xl:items-start">
            <div className="xl:sticky xl:top-24">
              <div className="mb-4 flex items-end justify-between border-b border-white/10 pb-4">
                <div>
                  <h2 className="font-['Bebas_Neue'] text-4xl leading-none tracking-wide">Explore Classes</h2>
                  <p className="mt-1.5 flex items-center gap-1.5 text-[11px] text-white/35">
                    <GripVertical className="h-3 w-3" /> Drag any class onto a day to schedule it
                  </p>
                </div>
                <div className="text-right">
                  <span className="font-['Oswald'] text-lg text-white/80">{String(filteredClasses.length).padStart(2, "0")}</span>
                  <span className="ml-2 text-[10px] uppercase tracking-wider text-white/30">matches</span>
                </div>
              </div>

              <div className="space-y-2 xl:h-[calc(100vh-13rem)] xl:min-h-[420px] xl:overflow-y-auto xl:pr-2 [scrollbar-color:rgba(255,255,255,0.18)_transparent] [scrollbar-width:thin]">
                <AnimatePresence initial={false}>
                  {filteredClasses.map((course) => {
                    const isExpanded = expandedId === course.id;
                    const isScheduling = schedulingId === course.id;
                    const isScheduled = schedule.some((item) => item.classId === course.id);
                    return (
                      <motion.article
                        layout
                        key={course.id}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -8 }}
                        className={`border bg-[#090909] transition ${draggingKey === course.id ? "opacity-40" : ""} ${
                          isExpanded || isScheduling ? "border-red-600/50 bg-[#0c0909]" : "border-white/10 hover:border-white/25 hover:bg-white/[0.025]"
                        }`}
                      >
                        <button
                          onClick={() => setExpandedId(isExpanded ? null : course.id)}
                          onPointerDown={(event) => beginDrag(event, { kind: "new", classId: course.id, levels: [course.levels[0]] })}
                          style={{ touchAction: "pan-y" }}
                          className="w-full cursor-grab p-4 text-left active:cursor-grabbing"
                          aria-expanded={isExpanded}
                        >
                          <div className="flex items-start gap-3.5">
                            <GripVertical className="mt-0.5 h-4 w-4 shrink-0 text-white/25" />
                            <span className={`mt-0.5 h-9 w-0.5 shrink-0 ${CATEGORY_COLORS[course.category]}`} />
                            <div className="min-w-0 flex-1">
                              <div className="mb-1.5 flex flex-wrap items-center gap-2">
                                <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-white/40">{course.category}</span>
                                <span className="text-white/20">/</span>
                                <span className="flex items-center gap-1 text-[10px] text-white/40"><Clock3 className="h-3 w-3" /> {course.duration} min</span>
                              </div>
                              <h3 className="font-['Oswald'] text-lg tracking-wide text-white">{course.name}</h3>
                              <div className="mt-2.5 flex flex-wrap gap-1.5">
                                {course.levels.map((item) => (
                                  <span key={item} className="border border-white/10 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-white/45">
                                    {item}
                                  </span>
                                ))}
                              </div>
                            </div>
                            <span
                              className={`mt-1 flex h-6 w-6 shrink-0 items-center justify-center border transition ${
                                isExpanded ? "border-red-600 bg-red-600/20" : "border-red-600/60 bg-red-600/10"
                              }`}
                            >
                              <ChevronDown
                                strokeWidth={2.75}
                                className={`h-4 w-4 text-red-500 transition-transform ${isExpanded ? "rotate-180" : ""}`}
                              />
                            </span>
                          </div>
                        </button>

                        <AnimatePresence initial={false}>
                          {isExpanded && (
                            <motion.div
                              initial={{ height: 0, opacity: 0 }}
                              animate={{ height: "auto", opacity: 1 }}
                              exit={{ height: 0, opacity: 0 }}
                              className="overflow-hidden"
                            >
                              <div className="border-t border-white/10 px-4 py-4 pl-8">
                                <p className="max-w-2xl text-sm leading-6 text-white/60">{course.description}</p>
                                <button
                                  onClick={() => {
                                    setSchedulingId(isScheduling ? null : course.id);
                                    setSelectedClassLevels([course.levels[0]]);
                                  }}
                                  className={`mt-4 inline-flex h-9 items-center gap-2 px-3.5 text-[11px] font-semibold uppercase tracking-wider transition ${
                                    isScheduled
                                      ? "bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20"
                                      : "bg-red-600 text-white hover:bg-red-700"
                                  }`}
                                >
                                  {isScheduled ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                                  {isScheduled ? "Add another time" : "Add to week"}
                                </button>
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>

                        <AnimatePresence initial={false}>
                          {isScheduling && (
                            <motion.div
                              initial={{ height: 0, opacity: 0 }}
                              animate={{ height: "auto", opacity: 1 }}
                              exit={{ height: 0, opacity: 0 }}
                              className="overflow-hidden"
                            >
                              <div className="space-y-4 border-t border-red-600/20 bg-red-950/10 p-4">
                                <div className="grid gap-3 sm:grid-cols-2">
                                  <label className="text-xs font-semibold uppercase tracking-wider text-white/45">
                                    Day
                                    <select value={selectedDay} onChange={(event) => setSelectedDay(event.target.value as Day)} className="mt-2 h-11 w-full border border-white/15 bg-black px-3 text-sm normal-case tracking-normal text-white outline-none focus:border-red-600">
                                      {DAYS.map((day) => <option key={day}>{day}</option>)}
                                    </select>
                                  </label>
                                  <div className="text-xs font-semibold uppercase tracking-wider text-white/45">
                                    Levels
                                    <p className="mt-1 text-[9px] font-normal normal-case tracking-normal text-white/30">
                                      Combine adjacent levels only — e.g. Beginner + Intermediate, not Beginner + Advanced.
                                    </p>
                                    <div className="mt-2 flex flex-wrap gap-1.5">
                                      {course.levels.map((lvl) => {
                                        const isSelected = selectedClassLevels.includes(lvl);
                                        return (
                                          <button
                                            key={lvl}
                                            type="button"
                                            onClick={() => toggleClassLevel(lvl)}
                                            className={`h-9 border px-2.5 text-[10px] font-semibold uppercase tracking-wider normal-case transition ${
                                              isSelected
                                                ? "border-red-600 bg-red-600 text-white"
                                                : "border-white/15 bg-black text-white/55 hover:border-white/35 hover:text-white"
                                            }`}
                                          >
                                            {lvl}
                                          </button>
                                        );
                                      })}
                                    </div>
                                  </div>
                                </div>
                                <div>
                                  <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-white/45">
                                    <span>Start time</span>
                                    <span className="font-['Oswald'] text-sm normal-case tracking-normal text-red-400">
                                      {formatTime(selectedTime)} – {formatTime(selectedTime + course.duration)}
                                    </span>
                                  </div>
                                  <input
                                    type="range"
                                    min={DAY_START}
                                    max={DAY_END - course.duration}
                                    step={TIME_STEP}
                                    value={Math.min(selectedTime, DAY_END - course.duration)}
                                    onChange={(event) => setSelectedTime(Number(event.target.value))}
                                    className="mt-3 h-2 w-full cursor-pointer appearance-none rounded-full bg-white/15 accent-red-600"
                                  />
                                  <div className="mt-1.5 flex justify-between text-[9px] uppercase tracking-wider text-white/30">
                                    <span>8:00 AM</span>
                                    <span>10:00 PM</span>
                                  </div>
                                </div>
                                <button
                                  onClick={() => addClass(course.id)}
                                  className="h-11 w-full bg-white px-5 text-xs font-bold uppercase tracking-wider text-black transition hover:bg-red-600 hover:text-white sm:w-auto"
                                >
                                  Place class
                                </button>
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </motion.article>
                    );
                  })}
                </AnimatePresence>
                {!filteredClasses.length && (
                  <div className="border border-dashed border-white/15 px-6 py-14 text-center text-white/45">
                    No classes match those filters. Try a different level or search.
                  </div>
                )}
              </div>
            </div>

            <aside className="min-w-0">
              <div className="mb-4 flex items-end justify-between border-b border-white/10 pb-4">
                <div>
                  <h2 className="font-['Bebas_Neue'] text-4xl leading-none tracking-wide">Your Week</h2>
                </div>
                {(schedule.length > 0 || breaks.length > 0) && (
                  <button
                    onClick={() => { setSchedule([]); setBreaks([]); }}
                    className="flex items-center gap-1.5 border border-red-600/60 bg-red-600/10 px-2.5 py-1.5 text-xs uppercase tracking-wider text-red-500 transition hover:border-red-600 hover:bg-red-600/20"
                  >
                    <RotateCcw className="h-3.5 w-3.5" /> Clear
                  </button>
                )}
              </div>

              <div className="mb-3 flex items-center justify-between gap-3 border border-dashed border-amber-500/30 bg-amber-500/[0.04] px-3 py-2.5">
                <div
                  onPointerDown={(event) => beginDrag(event, { kind: "break-new", length: DEFAULT_BREAK_LENGTH })}
                  style={{ touchAction: "none" }}
                  className={`flex cursor-grab touch-none items-center gap-2 border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-amber-400 transition active:cursor-grabbing ${
                    draggingKey === "break-source" ? "opacity-40" : "hover:bg-amber-500/20"
                  }`}
                >
                  <GripVertical className="h-3.5 w-3.5" />
                  <Coffee className="h-3.5 w-3.5" /> Break
                </div>
                <p className="text-[11px] text-white/35">Drag onto a day to add — click a placed break to change its length</p>
              </div>

              <div className="overflow-x-auto overflow-y-hidden border border-white/10 bg-[#070707] shadow-[0_16px_60px_rgba(0,0,0,0.24)]">
                <div className="flex min-w-[900px]">
                  {/* Hour gutter, like the time column on the left of Google Calendar */}
                  <div className="w-12 shrink-0 border-r border-white/10">
                    <div className="h-[52px] border-b border-white/10" />
                    <div className="relative" style={{ height: GRID_HEIGHT }}>
                      {HOUR_MARKS.map((mark) => (
                        <div
                          key={mark}
                          style={{ top: ((mark - DAY_START) / (DAY_END - DAY_START)) * GRID_HEIGHT }}
                          className={`absolute right-1.5 text-[9px] uppercase tracking-wider text-white/30 ${
                            mark === DAY_START ? "translate-y-0.5" : mark === DAY_END ? "-translate-y-full" : "-translate-y-1/2"
                          }`}
                        >
                          {formatHourLabel(mark)}
                        </div>
                      ))}
                    </div>
                  </div>

                  {DAYS.map((day) => {
                    const dayClasses = schedule.filter((item) => item.day === day);
                    const dayBreaks = breaks.filter((item) => item.day === day);
                    const dayEntries = [
                      ...dayClasses.map((item) => ({ kind: "class" as const, time: item.time, item })),
                      ...dayBreaks.map((item) => ({ kind: "break" as const, time: item.start, item })),
                    ].sort((a, b) => a.time - b.time);
                    const previewDuration = dragPayload ? durationOf(dragPayload) : 0;
                    const showPreview = dragOverDay === day && dragOverTime !== null && dragPayload;
                    const previewOverlaps =
                      showPreview && hasOverlap(day, dragOverTime!, previewDuration, excludeKeyOf(dragPayload!));

                    return (
                      <div key={day} className="min-w-[110px] flex-1 border-r border-white/10 last:border-r-0">
                        <div className="h-[52px] border-b border-white/10 bg-white/[0.035] px-2 py-2 text-center">
                          <p className="font-['Oswald'] text-sm uppercase tracking-wider text-white/80">{day.slice(0, 3)}</p>
                          <p className="mt-0.5 text-[10px] uppercase tracking-wider text-white/30">{dayClasses.length} {dayClasses.length === 1 ? "class" : "classes"}</p>
                        </div>
                        <div
                          data-day-col={day}
                          className={`relative transition ${dragOverDay === day ? "bg-red-600/[0.05]" : ""}`}
                          style={{ height: GRID_HEIGHT }}
                        >
                          {/* Hour gridlines */}
                          {HOUR_MARKS.map((mark) => (
                            <div
                              key={mark}
                              style={{ top: ((mark - DAY_START) / (DAY_END - DAY_START)) * GRID_HEIGHT }}
                              className="pointer-events-none absolute inset-x-0 border-t border-white/[0.05]"
                            />
                          ))}

                          {!dayEntries.length && !showPreview && (
                            <p className="pointer-events-none absolute inset-x-1 top-2 text-center text-[9px] uppercase leading-4 tracking-wider text-white/18">
                              Drop here
                            </p>
                          )}

                          {dayEntries.map((entry) => {
                            if (entry.kind === "class") {
                              const course = CURRICULUM.find((c) => c.id === entry.item.classId);
                              if (!course) return null;
                              const dragKey = `${entry.item.classId}-${entry.item.day}-${entry.item.time}`;
                              return (
                                <HoverCard
                                  key={dragKey}
                                  openDelay={300}
                                  closeDelay={80}
                                  open={detailKey === dragKey && !dragPayload}
                                  onOpenChange={(open) => setDetailKey(open ? dragKey : null)}
                                >
                                <motion.div
                                  layout
                                  onPointerDown={(event) =>
                                    beginDrag(event, {
                                      kind: "move",
                                      classId: entry.item.classId,
                                      fromDay: entry.item.day,
                                      fromTime: entry.item.time,
                                      levels: entry.item.levels,
                                    })
                                  }
                                  style={{ touchAction: "none", ...blockBox(entry.item.time, course.duration) }}
                                  className={`group absolute inset-x-1 z-10 cursor-grab overflow-hidden border border-white/10 bg-[#151013] text-left leading-tight transition hover:border-red-600/50 active:cursor-grabbing ${
                                    draggingKey === dragKey ? "opacity-40" : ""
                                  }`}
                                >
                                  <span className={`absolute inset-y-0 left-0 w-0.5 ${CATEGORY_COLORS[course.category]}`} />
                                  <HoverCardTrigger asChild>
                                    <div
                                      tabIndex={0}
                                      onPointerUp={(event) => {
                                        // Touch screens have no hover, so a tap opens the details.
                                        if (event.pointerType === "touch" && !dragPayload) setDetailKey(dragKey);
                                      }}
                                      className="flex h-full select-none flex-col justify-center px-1.5 py-1 outline-none focus-visible:bg-red-600/15"
                                    >
                                      <p className="truncate pl-1.5 text-[10px] font-semibold uppercase tracking-wider text-red-400">{formatTime(entry.item.time)}</p>
                                      <p className="truncate pl-1.5 font-['Oswald'] text-[13px] leading-tight text-white">{course.name}</p>
                                      {course.duration >= 60 && entry.item.levels && entry.item.levels.length > 0 && (
                                        <p className="truncate pl-1.5 text-[9px] uppercase tracking-wider text-white/55">{entry.item.levels.join(" / ")}</p>
                                      )}
                                    </div>
                                  </HoverCardTrigger>
                                  <button
                                    onClick={() => removeClass(entry.item.classId, entry.item.day, entry.item.time)}
                                    aria-label={`Remove ${course.name}`}
                                    className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center text-white/25 opacity-0 transition hover:text-red-400 group-hover:opacity-100 focus:opacity-100"
                                  >
                                    <X className="h-3 w-3" />
                                  </button>
                                </motion.div>
                                <HoverCardContent side="right" align="start" sideOffset={8} collisionPadding={12} className="w-72 rounded-none border-white/20 bg-[#0a0a0a] p-0 text-white shadow-2xl">
                                  <div className={`h-1 ${CATEGORY_COLORS[course.category]}`} />
                                  <div className="p-4">
                                    <p className="text-xs text-white/60">{course.category}</p>
                                    <p className="mt-0.5 font-['Oswald'] text-lg leading-tight tracking-wide">{course.name}</p>
                                    <p className="mt-2 text-sm text-red-400">
                                      {formatTime(entry.item.time)} – {formatTime(entry.item.time + course.duration)} ({course.duration} min)
                                    </p>
                                    {entry.item.levels && entry.item.levels.length > 0 && <p className="mt-1 text-sm text-white/75">{entry.item.levels.join(", ")}</p>}
                                    <p className="mt-3 border-t border-white/10 pt-3 text-sm leading-6 text-white/75">{course.description}</p>
                                  </div>
                                </HoverCardContent>
                                </HoverCard>
                              );
                            }

                            const isEditing = editingBreakId === entry.item.id;
                            const length = entry.item.end - entry.item.start;
                            const isShort = length < 30;
                            return (
                              <motion.div
                                layout
                                key={entry.item.id}
                                onPointerDown={
                                  isEditing ? undefined : (event) => beginDrag(event, { kind: "break-move", breakId: entry.item.id, length })
                                }
                                title={isEditing ? undefined : `${entry.item.label}, ${formatTime(entry.item.start)}–${formatTime(entry.item.end)}`}
                                style={{ touchAction: "none", ...blockBox(entry.item.start, length) }}
                                className={`group absolute inset-x-1 flex flex-col justify-center border border-dashed border-amber-500/40 bg-[#17110a] px-1.5 text-left leading-tight transition hover:border-amber-500/70 ${
                                  isEditing ? "z-30 overflow-visible" : "z-10 cursor-grab overflow-hidden active:cursor-grabbing"
                                } ${draggingKey === entry.item.id ? "opacity-40" : ""}`}
                              >
                                <button onClick={() => setEditingBreakId(isEditing ? null : entry.item.id)} className="w-full select-none text-left">
                                  {isShort ? (
                                    <p className="truncate text-[10px] font-semibold leading-none text-amber-400">{entry.item.label} · {length} min</p>
                                  ) : (
                                    <>
                                      <p className="truncate text-[9px] font-semibold uppercase leading-tight tracking-wider text-amber-400">
                                        {formatTime(entry.item.start)}–{formatTime(entry.item.end)}
                                      </p>
                                      <p className="truncate font-['Oswald'] text-xs leading-tight text-white/70">{entry.item.label}</p>
                                    </>
                                  )}
                                </button>
                                <button
                                  onClick={() => removeBreak(entry.item.id)}
                                  aria-label={`Remove ${entry.item.label}`}
                                  className={`absolute right-0.5 flex w-5 items-center justify-center bg-[#17110a] text-white/60 opacity-0 transition hover:text-red-400 group-hover:opacity-100 focus:opacity-100 ${isShort ? "inset-y-0" : "top-0.5 h-5"}`}
                                >
                                  <X className="h-3 w-3" />
                                </button>

                                {isEditing && (
                                  <div
                                    className={`absolute w-56 space-y-2 border border-amber-500/30 bg-[#0a0a0a] p-3 shadow-2xl ${
                                      DAYS.indexOf(day) >= 5 ? "right-0" : "left-0"
                                    } ${entry.item.start >= DAY_END - 180 ? "bottom-full mb-1" : "top-full mt-1"}`}
                                  >
                                    <input
                                      value={entry.item.label}
                                      onChange={(event) => updateBreak(entry.item.id, { label: event.target.value })}
                                      placeholder="Break"
                                      className="h-8 w-full border border-white/15 bg-black px-2 text-xs text-white outline-none focus:border-amber-500"
                                    />
                                    <div className="flex items-center justify-between text-[9px] uppercase tracking-wider text-white/40">
                                      <span>Length</span>
                                      <span className="text-amber-400">{length} min</span>
                                    </div>
                                    <input
                                      type="range"
                                      min={TIME_STEP}
                                      max={Math.min(240, DAY_END - entry.item.start)}
                                      step={TIME_STEP}
                                      value={length}
                                      onChange={(event) => {
                                        const newLength = Number(event.target.value);
                                        updateBreak(entry.item.id, { end: Math.min(DAY_END, entry.item.start + newLength) });
                                      }}
                                      className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-white/15 accent-amber-500"
                                    />
                                    <button
                                      onClick={() => setEditingBreakId(null)}
                                      className="h-8 w-full bg-amber-500 text-[10px] font-bold uppercase tracking-wider text-black transition hover:bg-amber-400"
                                    >
                                      Done
                                    </button>
                                  </div>
                                )}
                              </motion.div>
                            );
                          })}

                          {/* Live drop preview, like the shaded block Google Calendar shows while dragging */}
                          {showPreview && (
                            <div
                              style={{
                                ...blockBox(dragOverTime!, previewDuration),
                              }}
                              className={`pointer-events-none absolute inset-x-1 z-20 border border-dashed px-1.5 ${previewDuration < 30 ? "" : "py-1"} ${
                                previewOverlaps ? "border-red-500 bg-red-500/20" : "border-red-500 bg-red-500/10"
                              }`}
                            >
                              <p className="truncate text-[9px] font-semibold uppercase tracking-wider text-white">
                                {formatTime(dragOverTime!)}
                                {previewOverlaps ? " · No room" : ""}
                              </p>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="border-x border-b border-white/10 bg-[#0a0a0a] p-4">
                <div className="mb-4 flex items-center justify-between border-b border-white/10 pb-4">
                  <div>
                    <p className="text-xs uppercase tracking-wider text-white/35">Your intensive</p>
                    <p className="mt-1 font-['Oswald'] text-lg text-white">{schedule.length} {schedule.length === 1 ? "class" : "classes"}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs uppercase tracking-wider text-white/35">Training time</p>
                    <p className="mt-1 font-['Oswald'] text-lg text-red-500">{Math.floor(totalMinutes / 60)}h {totalMinutes % 60}m</p>
                  </div>
                </div>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <button
                    onClick={sendForConsultation}
                    disabled={!schedule.length}
                    className="flex h-12 w-full items-center justify-center gap-2.5 bg-red-600 px-4 font-['Oswald'] text-sm uppercase tracking-[0.14em] text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:bg-white/[0.07] disabled:text-white/25"
                  >
                    Send for consultation
                    <Send className="h-4 w-4" />
                  </button>
                  <button
                    onClick={exportPlan}
                    disabled={!schedule.length}
                    className="flex h-12 w-full items-center justify-center gap-2.5 border border-white/15 bg-transparent px-4 font-['Oswald'] text-sm uppercase tracking-[0.14em] text-white/80 transition hover:border-white/35 hover:text-white disabled:cursor-not-allowed disabled:border-white/5 disabled:text-white/20"
                  >
                    <Share2 className="h-4 w-4" />
                    Export schedule
                  </button>
                </div>
                <p className="mt-3 text-center text-xs leading-5 text-white/35">
                  "Send for consultation" goes straight to our Take 2 team. "Export schedule" lets you share your plan with a parent, studio director, or anyone else.
                </p>
                <p className="mt-4 border-t border-white/10 pt-3 text-center text-[11px] italic leading-5 text-white/30">
                  All times, levels, and details here are just a starting point — we'd love to chat and shape them together with you.
                </p>
              </div>
            </aside>
          </div>
        </div>
      </section>

      <AnimatePresence>
        {notice && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 20 }} className="fixed bottom-6 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 bg-white px-5 py-3 text-sm font-semibold text-black shadow-2xl">
            <Check className="h-4 w-4 text-emerald-600" /> {notice}
          </motion.div>
        )}
      </AnimatePresence>

      {dragPayload && dragPos && (
        <div
          className="pointer-events-none fixed z-50 flex items-center gap-2 border border-red-600/60 bg-black px-3 py-2 text-xs font-semibold uppercase tracking-wider text-white shadow-2xl"
          style={{ left: dragPos.x + 14, top: dragPos.y + 14 }}
        >
          {dragPayload.kind === "break-new" || dragPayload.kind === "break-move" ? (
            <>
              <Coffee className="h-3.5 w-3.5 text-amber-400" /> Break
            </>
          ) : (
            <>
              <GripVertical className="h-3.5 w-3.5 text-red-500" />
              {CURRICULUM.find((c) => c.id === dragPayload.classId)?.name ?? "Class"}
            </>
          )}
        </div>
      )}
    </div>
  );
}
