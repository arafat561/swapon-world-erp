import React, { useState, useEffect } from "react";
import { supabase } from "../supabaseClient";
import {
  Check, Plus, Film, MapPin, Trash2, X, FileText, ExternalLink, Search,
  HardDrive, FileCode, Image as ImageIcon, Zap, Copy, Pencil, RotateCcw,
  CheckCheck, Hourglass, FileCheck, Users, AlertCircle, Clapperboard,
} from "lucide-react";

/* ───────────── কনস্ট্যান্ট ───────────── */
const ASSIGNEE_NAMES = {
  all: "সবাই",
  head: "ক্রিয়েটিভ ডিরেক্টর",
  video_editor: "ভিডিও এডিটর",
  designer: "গ্রাফিক ডিজাইনার",
  videographer: "সিনেমাটোগ্রাফার / শুটার",
};

const ROLE_LIST = [
  { id: "video_editor", label: "🎬 ভিডিও এডিটর", bar: "bg-blue-500" },
  { id: "designer", label: "🎨 গ্রাফিক ডিজাইনার", bar: "bg-emerald-500" },
  { id: "videographer", label: "📹 সিনেমাটোগ্রাফার / শুটার", bar: "bg-amber-500" },
];

const DEPT_OF = { video_editor: "video", designer: "design", videographer: "shoot" };

const CARD = "rounded-2xl bg-white dark:bg-[#141416] border border-stone-200/70 dark:border-zinc-800/80 shadow-2xs";
const INPUT = "w-full px-3 py-2 rounded-xl border border-stone-200 dark:border-zinc-800 bg-stone-50/50 dark:bg-zinc-900 text-sm text-zinc-900 dark:text-white";
const BTN_DARK = "px-4 py-1.5 rounded-lg bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 font-semibold cursor-pointer text-xs";

const PRESETS = [
  {
    key: "reels", label: "📱 রিলস ও শর্টস (৯:১৬)", sub: "ভিডিও + স্ক্রিপ্ট অটো", border: "border-amber-200 dark:border-amber-900/40",
    data: {
      title: "নতুন ইনস্টাগ্রাম ও টিকটক রিলস এডিটিং (৯:১৬)", assignee: "video_editor", category: "today", due: "আজকের ভেতর (Today)", urgent: true,
      ref: "https://youtube.com/shorts/sample-reels-reference",
      script: `[হুক (০-৩ সেকেন্ড)]:\n"আপনি কি জানেন আপনার বিজনেসের সেলস ৩০% কমে যেতে পারে মাত্র একটি ভুলের কারণে?"\n\n[বডি (৩-২০ সেকেন্ড)]:\n"স্বপনস ওয়ার্ল্ড এর প্রিমিয়াম ভিডিও প্রোডাকশন দিয়ে আপনার ব্র‍্যান্ডকে নিয়ে যান অনন্য উচ্চতায়।"\n\n[কল টু অ্যাকশন (২০-৩০ সেকেন্ড)]:\n"দেরি না করে আজই বায়োতে দেওয়া লিংকে ক্লিক করুন অথবা ইনবক্সে মেসেজ পাঠান!"`,
      notes: "প্রথম ৩ সেকেন্ডের হুক, দ্রুত ট্রানজিশন, কাইনেটিক সাবটাইটেল এবং ট্রেন্ডিং মিউজিক সিঙ্ক।",
    },
  },
  {
    key: "voiceover", label: "🎙️ ভয়েসওভার ও সাউন্ড", sub: "পূর্ণ স্ক্রিপ্ট সহ", border: "border-blue-200 dark:border-blue-900/40",
    data: {
      title: "ভয়েসওভার ও সাউন্ড সিঙ্ক মাস্টার (Audio & Voiceover)", assignee: "video_editor", category: "today", due: "আজ রাত ৮:০০", urgent: true,
      ref: "https://drive.google.com/file/d/voiceover-audio-reference/view",
      script: `[ভয়েসওভার মাস্টার স্ক্রিপ্ট]:\n"সঠিক পরিকল্পনাই একটি সফল ব্র্যান্ডের মূল ভিত্তি। প্রতিটি ভিজ্যুয়াল, প্রতিটি কালার টোন আর প্রতিটি কাট—আমরা সাজিয়ে তুলি আপনার স্বপ্নের মতো করে।"`,
      notes: "ব্যাকগ্রাউন্ড নয়েজ রিমুভ, অ্যাম্বিয়েন্স লেভেল -14 LUFS নরম্যালাইজ এবং ডায়ালগ সিঙ্ক।",
    },
  },
  {
    key: "youtube", label: "📺 ইউটিউব ফুল ভিডিও", sub: "আগামী ৭ দিনের ভেতর", border: "border-purple-200 dark:border-purple-900/40",
    data: {
      title: "ইউটিউব ফুল ডকুমেন্টারি ভিডিও কাট ও কালার গ্রেড (১৬:৯)", assignee: "video_editor", category: "7days", due: "আগামী ৭ দিনের ভেতর (7 Days)", urgent: false,
      ref: "https://youtube.com/watch?v=sample-documentary-grade",
      script: `[ডকুমেন্টারি ভয়েসওভার পর্ব ০১]:\n"ঢাকার বুকে ক্রিয়েটিভ ইন্ডাস্ট্রির নতুন বিপ্লব শুরু হয়েছিল এই স্টুডিও থেকেই..."`,
      notes: "১৬:৯ ফুল এইচডি/৪কে রেন্ডার, বি-রোল সিঙ্ক, সাউন্ড ইফেক্টস এবং Rec.709 কালার গ্রেডিং।",
    },
  },
  {
    key: "banner", label: "🎨 সোশ্যাল ব্যানার সেট", sub: "আজকের কাজ", border: "border-emerald-200 dark:border-emerald-900/40",
    data: {
      title: "সোশ্যাল মিডিয়া স্কয়ার পোস্ট ও ব্যানার ডিজাইন সেট", assignee: "designer", category: "today", due: "আজকের ভেতর (Today)", urgent: true, ref: "",
      script: `[ব্যানার টাইপোগ্রাফি ও কপি]:\n"SUMMER DROP 2026 • FLAT 40% OFF"\nসাব-টেক্সট: "Shop Now at Swapon's World"`,
      notes: "১০৮০x১০৮০ স্কয়ার পোস্ট এবং ১০৮০x১৯২০ স্টোরি সাইজ। লেয়ারসহ পিএসডি ফাইল রেডি করুন।",
    },
  },
  {
    key: "catalog", label: "📖 ক্যাটালগ ও ফটো", sub: "৭ দিনের শিডিউল", border: "border-stone-200 dark:border-zinc-800",
    data: {
      title: "প্রোডাক্ট লুকবুক ও হাই-এন্ড ফটো রিটাচিং", assignee: "designer", category: "7days", due: "আগামী ৭ দিনের শিডিউল", urgent: false, ref: "",
      script: `[লুকবুক কালার থিম]:\n"অটাম ওয়ার্ম টোনস, রিচ শ্যাডো, হাইপার-শার্প ফ্যাব্রিক ডিটেইলস।"`,
      notes: "স্কিন রিটাচিং, ব্যাকগ্রাউন্ড ক্লিনআপ এবং কালার ব্যালান্স — ক্লায়েন্ট অ্যাপ্রুভালের জন্য।",
    },
  },
  {
    key: "shoot", label: "📹 আউটডোর শুট", sub: "আজ দুপুর ২:৩০ PM", border: "border-amber-200 dark:border-amber-900/40",
    data: {
      title: "নতুন প্রোডাক্ট ক্যাম্পেইন — আউটডোর শুট", assignee: "videographer", category: "today", due: "আজ দুপুর ২:৩০ PM", urgent: true,
      ref: "https://youtube.com/shorts/cinematic-outdoor-shoot",
      location: "ধানমন্ডি লেক ও আউটডোর স্পট", gear: "Sony FX3 • 24-70mm • Ronin RS3 Gimbal • 4K 60fps",
      script: `[শুট শট-লিস্ট]:\n১. মডেলের এন্ট্রি স্লো মোশন (120fps)\n২. প্রোডাক্টের ম্যাক্রো ও টেক্সচার শট\n৩. সানসেট সিলুয়েট গোল্ডেন আওয়ার ট্রানজিশন`,
      notes: "ন্যাচারাল গোল্ডেন আওয়ার লাইট। ফুটেজ দ্রুত গুগল ড্রাইভ স্টুডিওতে ব্যাকআপ দিন।",
    },
  },
];

const TIMEFRAMES = [
  { id: "today", label: "⚡ আজকের কাজ", due: "আজকের ভেতর (Today)", urgent: true },
  { id: "tomorrow", label: "📅 কালকের কাজ", due: "আগামীকাল (Tomorrow)", urgent: false },
  { id: "7days", label: "🟣 আগামী ৭ দিন", due: "আগামী ৭ দিনের ভেতর (7 Days)", urgent: false },
  { id: "15days", label: "🏆 ১৫ দিনের প্রজেক্ট", due: "১৫ দিনের প্রজেক্ট মাইলস্টোন", urgent: false },
];

const mkTask = (id, p, extra = {}) => ({
  id, title: p.title, assignee: p.assignee, assigneeName: ASSIGNEE_NAMES[p.assignee], department: DEPT_OF[p.assignee],
  deadlineCategory: p.category, dueDate: p.due, completed: false, isUrgent: p.urgent,
  referenceVideoUrl: p.ref || undefined, scriptText: p.script, notes: p.notes,
  location: p.location, gearInfo: p.gear, ...extra,
});

const INITIAL_STUDIO_TASKS = [
  mkTask("task-vid-1", PRESETS[0].data),
  mkTask("task-vid-2", PRESETS[1].data),
  mkTask("task-vid-3", { title: "প্রোডাক্ট টিজার ও বি-রোল কাট — রিভিশন পেন্ডিং", assignee: "video_editor", category: "tomorrow", due: "কালকের ভেতরেই শেষ করতে হবে", urgent: false, ref: "https://youtube.com/shorts/product-teaser-sample", script: `[টিজার টেক্সট সুপার]:\n"আগামীকাল আসছে নতুন চমক। চোখ রাখুন স্বপনস ওয়ার্ল্ড পেইজে!"`, notes: "হেডের রিভিউ: মিউজিকের বিটের সাথে কাট ফাস্ট করতে হবে।" }, { statusState: "not_done" }),
  mkTask("task-vid-4", PRESETS[2].data),
  mkTask("task-des-1", PRESETS[3].data),
  mkTask("task-des-2", { title: "ক্যাটালগ ও ফটো ম্যানিপুলেশন — কারেকশন পেন্ডিং", assignee: "designer", category: "tomorrow", due: "কালকের মধ্যে", urgent: false, notes: "স্কিন রিটাচিং এবং প্রোডাক্টের কালার কারেকশন এখনো হয় নাই।" }, { statusState: "not_done" }),
  mkTask("task-sht-1", PRESETS[5].data, { shootTime: "দুপুর ২:৩০ PM – ৫:০০ PM" }),
  mkTask("task-vid-5", { title: "ইউটিউব ইন্ট্রো ও মোশন গ্রাফিক্স কাট", assignee: "video_editor", category: "today", due: "আজ দুপুর ২:০০", urgent: false, notes: "ফাইনাল রেন্ডার সম্পন্ন, ড্রাইভ স্টুডিও ফোল্ডারে আপলোড করা আছে।" }, { completed: true, statusState: "completed" }),
];

const INITIAL_STUDIO_FILES = [
  { id: "file-vid-1", title: "সামার সেলস ৯:১৬ ভার্টিক্যাল রিলস — ড্রাফট রেন্ডার", fileName: "Summer_Reels_Hook_V3_4K.mp4", fileType: "video", fileFormat: "MP4 (4K 60fps)", fileSize: "285 MB", driveUrl: "https://drive.google.com/drive/folders/swapons_world_video", owner: "video_editor", ownerName: "ভিডিও এডিটর", status: "ready_for_review", uploadedAt: "ড্রাফট", notes: "কালার গ্রেডিং Rec.709, সাউন্ড -14 LUFS। হেডের রিভিউর জন্য প্রস্তুত।" },
  { id: "file-vid-2", title: "ইউটিউব মাস্টার ডকুমেন্টারি কাট (১৬:৯)", fileName: "Youtube_Documentary_16x9_Master.mp4", fileType: "video", fileFormat: "MP4 (4K UHD)", fileSize: "3.4 GB", driveUrl: "https://drive.google.com/drive/folders/swapons_world_video", owner: "video_editor", ownerName: "ভিডিও এডিটর", status: "needs_revision", uploadedAt: "ড্রাফট", notes: "হেডের কমেন্ট: বি-রোলে আরো ২টা স্লো-মোশন শট যোগ করতে হবে, বিজিএম ভলিউম কমাতে হবে।" },
  { id: "file-des-1", title: "সামার কালেকশন স্কয়ার পোস্ট ব্যানার (১০৮০x১০৮০)", fileName: "Summer_Collection_Banner_1080x1080.psd", fileType: "image", fileFormat: "Photoshop (.psd)", fileSize: "420 MB", driveUrl: "https://drive.google.com/drive/folders/swapons_world_design", owner: "designer", ownerName: "গ্রাফিক ডিজাইনার", status: "approved", uploadedAt: "অ্যাপ্রুভড", notes: "সব লেয়ার আনগ্রুপড ও ফন্ট আউটলাইন করা।" },
  { id: "file-sht-1", title: "ধানমন্ডি লেক আউটডোর শুট র ফুটেজ", fileName: "Dhanmondi_Lake_Raw_Clips", fileType: "folder", fileFormat: "Sony XAVC S (4K 60fps)", fileSize: "48 GB", driveUrl: "https://drive.google.com/drive/folders/swapons_world_footage", owner: "videographer", ownerName: "সিনেমাটোগ্রাফার / শুটার", status: "approved", uploadedAt: "অ্যাপ্রুভড", notes: "৬০টি ক্লিপ গুগল ড্রাইভে ব্যাকআপ সম্পন্ন।" },
];

/* ───────────── ছোট কম্পোনেন্ট ───────────── */
function Modal({ title, subtitle, onClose, children, footer, wide }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 backdrop-blur-xs p-4 overflow-y-auto">
      <div className={`w-full ${wide ? "max-w-xl" : "max-w-lg"} max-h-[90vh] flex flex-col bg-white dark:bg-[#141416] rounded-2xl shadow-xl border border-stone-200/80 dark:border-zinc-800/80 p-6 space-y-4 my-8`}>
        <div className="flex items-start justify-between pb-2 border-b border-stone-100 dark:border-zinc-800">
          <div>
            <h3 className="text-base font-bold text-zinc-950 dark:text-white">{title}</h3>
            {subtitle && <p className="text-xs text-stone-400 mt-0.5">{subtitle}</p>}
          </div>
          <button type="button" onClick={onClose} className="text-stone-400 cursor-pointer"><X className="h-4 w-4" /></button>
        </div>
        <div className="overflow-y-auto pr-1 space-y-3 flex-1 text-xs">{children}</div>
        {footer && <div className="pt-3 border-t border-stone-100 dark:border-zinc-800 flex items-center justify-end gap-2">{footer}</div>}
      </div>
    </div>
  );
}

const Lbl = ({ children }) => <label className="block font-medium mb-1 text-xs text-zinc-700 dark:text-zinc-300">{children}</label>;

const fmt2 = (n) => (n < 10 ? "০" + n : String(n));

/* ───────────── মূল কম্পোনেন্ট ───────────── */
export default function CreativeIT({
  deptObj, allTasks = [], selectedHistoryDate, todayStr,
  onInsertTask, onToggleStatus, onDeleteTask, isBoss = false,
}) {
  const [studioRole, setStudioRole] = useState(isBoss ? "all" : "video_editor");
  const [studioTasks, setStudioTasks] = useState(INITIAL_STUDIO_TASKS);
  const [studioFiles, setStudioFiles] = useState(INITIAL_STUDIO_FILES);

  const [taskSectionTab, setTaskSectionTab] = useState("pending");
  const [fileSectionTab, setFileSectionTab] = useState("pending");
  const [statusColorFilter, setStatusColorFilter] = useState("all");
  const [taskSearch, setTaskSearch] = useState("");
  const [fileSearch, setFileSearch] = useState("");
  const [fileTypeFilter, setFileTypeFilter] = useState("all");

  const [expandedScripts, setExpandedScripts] = useState({});
  const [copiedTaskId, setCopiedTaskId] = useState(null);

  const [showAddTaskModal, setShowAddTaskModal] = useState(false);
  const emptyForm = { title: "", assignee: "video_editor", category: "today", due: "", ref: "", script: "", notes: "", location: "", gear: "", urgent: false };
  const [form, setForm] = useState(emptyForm);
  const setF = (patch) => setForm((p) => ({ ...p, ...patch }));
  const [editingTask, setEditingTask] = useState(null);

  const [showAddFileModal, setShowAddFileModal] = useState(false);
  const emptyFileForm = { title: "", name: "", type: "video", format: "MP4 (4K 60fps)", size: "", url: "", notes: "" };
  const [fileForm, setFileForm] = useState(emptyFileForm);
  const setFF = (patch) => setFileForm((p) => ({ ...p, ...patch }));
  const [editingFile, setEditingFile] = useState(null);

  /* লোড */
  useEffect(() => {
    try {
      const t = localStorage.getItem("swapons_world_studio_tasks");
      if (t) setStudioTasks(JSON.parse(t));
      const f = localStorage.getItem("swapons_world_studio_files");
      if (f) setStudioFiles(JSON.parse(f));
    } catch (e) {}
  }, []);

  const persistTasks = (next) => {
    setStudioTasks(next);
    try { localStorage.setItem("swapons_world_studio_tasks", JSON.stringify(next)); } catch (e) {}
  };
  const persistFiles = (next) => {
    setStudioFiles(next);
    try { localStorage.setItem("swapons_world_studio_files", JSON.stringify(next)); } catch (e) {}
  };

  /* Supabase টাস্ক + লোকাল রিচ ডেটা মার্জ (স্ক্রিপ্ট/রেফারেন্স হারাবে না) */
  const externalCreativeTasks = allTasks
    .filter((t) => t.role === "creative_it" && !(t.title || "").includes("[PLAN:"))
    .map((t) => {
      const cleanTitle = (t.title || "").replace(/^\[\d{4}-\d{2}-\d{2}\]\s*/, "");
      const isDesign = cleanTitle.startsWith("[DESIGN]");
      const isShoot = cleanTitle.startsWith("[VIDEOGRAPHER]");
      const isDone = t.status === "Done" || t.status === "Completed";
      const role = isDesign ? "designer" : isShoot ? "videographer" : "video_editor";
      return {
        id: `db-task-${t.id}`, dbId: t.id,
        title: cleanTitle.replace(/^\[(VIDEOGRAPHER|VIDEO|DESIGN)\]\s*/, ""),
        assignee: role, assigneeName: ASSIGNEE_NAMES[role], department: DEPT_OF[role],
        deadlineCategory: "today", dueDate: selectedHistoryDate || todayStr || "আজকের ভেতর",
        completed: isDone, statusState: isDone ? "completed" : undefined,
        notes: t.time ? `ERP সময়: ${t.time}` : undefined, isFromDb: true, rawDbTask: t,
      };
    });

  const studioByTitle = new Map(studioTasks.map((s) => [s.title, s]));
  const usedTwins = new Set();
  const mergedExternal = externalCreativeTasks.map((et) => {
    const twin = studioByTitle.get(et.title);
    if (!twin) return et;
    usedTwins.add(twin.id);
    return {
      ...twin, id: et.id, dbId: et.dbId, rawDbTask: et.rawDbTask, isFromDb: true, studioId: twin.id,
      completed: et.completed,
      statusState: et.completed ? "completed" : twin.statusState === "not_done" ? "not_done" : undefined,
    };
  });
  const combinedTasks = [...mergedExternal, ...studioTasks.filter((s) => !usedTwins.has(s.id))];

  /* স্ক্রিপ্ট কপি */
  const copyText = (taskId, text) => {
    const done = () => { setCopiedTaskId(taskId); setTimeout(() => setCopiedTaskId(null), 2000); };
    const fallback = () => {
      try {
        const ta = document.createElement("textarea");
        ta.value = text; ta.style.position = "fixed"; ta.style.left = "-999999px";
        document.body.appendChild(ta); ta.select(); document.execCommand("copy"); document.body.removeChild(ta);
      } catch (e) {}
      done();
    };
    if (navigator?.clipboard?.writeText) navigator.clipboard.writeText(text).then(done).catch(fallback);
    else fallback();
  };

  /* টাস্ক অ্যাকশন */
  const toggleTask = async (task) => {
    const next = !task.completed;
    if (task.isFromDb && task.rawDbTask && onToggleStatus) {
      await onToggleStatus(task.rawDbTask, next ? "Done" : "Pending");
      return;
    }
    persistTasks(studioTasks.map((t) => (t.id === task.id ? { ...t, completed: next, statusState: next ? "completed" : undefined } : t)));
  };

  const revertTaskToPending = async (task) => {
    if (task.isFromDb && task.rawDbTask && onToggleStatus) {
      await onToggleStatus(task.rawDbTask, "Pending");
      return;
    }
    persistTasks(studioTasks.map((t) => (t.id === task.id ? { ...t, completed: false, statusState: "not_done" } : t)));
  };

  const cycleTaskStatus = async (task) => {
    if (task.isFromDb && task.rawDbTask && onToggleStatus) {
      await onToggleStatus(task.rawDbTask, "Done");
      return;
    }
    persistTasks(studioTasks.map((t) => {
      if (t.id !== task.id) return t;
      if (t.completed) return { ...t, completed: false, statusState: "not_done" };
      if (t.statusState === "not_done") return { ...t, completed: false, statusState: undefined, isUrgent: true, deadlineCategory: "today", dueDate: "আজকের ভেতর (Today)" };
      return { ...t, completed: true, statusState: "completed" };
    }));
  };

  const handleDeleteTask = async (task) => {
    if (!window.confirm("এই কাজটি স্থায়ীভাবে ডিলিট করবেন?")) return;
    if (task.dbId && onDeleteTask) await onDeleteTask(task.dbId);
    const twinId = task.studioId || (!task.isFromDb ? task.id : null);
    if (twinId) persistTasks(studioTasks.filter((t) => t.id !== twinId));
  };

  /* নতুন কাজ */
  const applyPreset = (p) => {
    const d = p.data;
    setF({ title: d.title, assignee: d.assignee, category: d.category, due: d.due, urgent: d.urgent, ref: d.ref || "", script: d.script || "", notes: d.notes || "", location: d.location || "", gear: d.gear || "" });
  };
  const applyTimeframe = (tf) => setF({ category: tf.id, due: tf.due, urgent: tf.urgent });

  const handleAddTask = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    const prefix = form.assignee === "designer" ? "[DESIGN]" : form.assignee === "videographer" ? "[VIDEOGRAPHER]" : "[VIDEO]";
    const title = form.title.trim();
    const dueFallback = TIMEFRAMES.find((t) => t.id === form.category)?.due || "আজকের ভেতর";

    // শুধু একবার ডেটাবেসে যাবে (আগে দুইবার ইনসার্ট হতো)
    if (onInsertTask) await onInsertTask("creative_it", `${prefix} ${title}`, "Pending");

    const newTask = {
      id: `studio-task-${Date.now()}`, title, assignee: form.assignee, assigneeName: ASSIGNEE_NAMES[form.assignee],
      department: DEPT_OF[form.assignee], deadlineCategory: form.category, dueDate: form.due || dueFallback,
      completed: false, isUrgent: form.urgent,
      referenceVideoUrl: form.ref.trim() || undefined, scriptText: form.script.trim() || undefined,
      notes: form.notes.trim() || undefined, location: form.location.trim() || undefined, gearInfo: form.gear.trim() || undefined,
    };
    persistTasks([newTask, ...studioTasks]);
    setForm(emptyForm);
    setShowAddTaskModal(false);
  };

  const handleSaveEditTask = (e) => {
    e.preventDefault();
    if (!editingTask) return;
    const { dbId, rawDbTask, isFromDb, studioId, ...clean } = editingTask;
    const targetId = studioId || clean.id;
    persistTasks(studioTasks.map((t) => (t.id === targetId ? { ...clean, id: targetId } : t)));
    setEditingTask(null);
  };

  /* ফাইল */
  const handleAddFile = (e) => {
    e.preventDefault();
    if (!fileForm.title.trim() || !fileForm.name.trim()) return;
    const owner = studioRole === "all" ? "video_editor" : studioRole;
    const item = {
      id: `studio-file-${Date.now()}`, title: fileForm.title.trim(), fileName: fileForm.name.trim(), fileType: fileForm.type,
      fileFormat: fileForm.format.trim() || "Drive File", fileSize: fileForm.size.trim() || "Cloud Link",
      driveUrl: fileForm.url.trim() || "#", owner, ownerName: ASSIGNEE_NAMES[owner], status: "ready_for_review",
      uploadedAt: new Date().toLocaleString("bn-BD", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }),
      notes: fileForm.notes.trim() || undefined,
    };
    persistFiles([item, ...studioFiles]);
    setFileForm(emptyFileForm);
    setShowAddFileModal(false);
  };

  const setFileStatus = (id, status) => persistFiles(studioFiles.map((f) => (f.id === id ? { ...f, status } : f)));
  const deleteFile = (id) => { if (window.confirm("ফাইলটি ডিলিট করবেন?")) persistFiles(studioFiles.filter((f) => f.id !== id)); };
  const handleSaveEditFile = (e) => {
    e.preventDefault();
    if (!editingFile) return;
    persistFiles(studioFiles.map((f) => (f.id === editingFile.id ? editingFile : f)));
    setEditingFile(null);
  };

  /* ফিল্টার ও হিসাব */
  const getMeta = (task) => {
    if (task.completed) return { text: "সম্পন্ন", cls: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20", border: "border-l-[3px] border-l-emerald-500", type: "completed" };
    if (task.statusState === "not_done") return { text: "পেন্ডিং / বাকি", cls: "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20", border: "border-l-[3px] border-l-rose-500", type: "not_done" };
    if (task.isUrgent || task.deadlineCategory === "today") return { text: "আজকের জরুরি", cls: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20", border: "border-l-[3px] border-l-amber-500", type: "today" };
    return { text: "৭ দিনের ভেতর", cls: "bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20", border: "border-l-[3px] border-l-purple-500", type: "week" };
  };

  const roleTasks = combinedTasks.filter((t) => studioRole === "all" || t.assignee === studioRole);
  const q = taskSearch.trim().toLowerCase();
  const matchQ = (t) => !q || [t.title, t.notes, t.assigneeName].some((v) => (v || "").toLowerCase().includes(q));
  const pendingTasks = roleTasks.filter((t) => !t.completed);
  const approvedTasks = roleTasks.filter((t) => t.completed);
  const filteredTasks = (taskSectionTab === "approved"
    ? approvedTasks
    : pendingTasks.filter((t) => statusColorFilter === "all" || getMeta(t).type === statusColorFilter)
  ).filter(matchQ);

  const roleFiles = studioFiles.filter((f) => studioRole === "all" || f.owner === studioRole);
  const fq = fileSearch.toLowerCase();
  const displayFiles = roleFiles.filter((f) =>
    (f.title.toLowerCase().includes(fq) || f.fileName.toLowerCase().includes(fq) || (f.notes || "").toLowerCase().includes(fq)) &&
    (fileTypeFilter === "all" || f.fileType === fileTypeFilter));
  const pendingFiles = displayFiles.filter((f) => f.status !== "approved");
  const approvedFiles = displayFiles.filter((f) => f.status === "approved");
  const reviewCount = roleFiles.filter((f) => f.status === "ready_for_review").length;
  const revisionCount = roleFiles.filter((f) => f.status === "needs_revision").length;

  const totalTasks = roleTasks.length;
  const completedTasks = approvedTasks.length;
  const notDoneTasks = roleTasks.filter((t) => !t.completed && t.statusState === "not_done").length;
  const todayActionTasks = roleTasks.filter((t) => !t.completed && (t.deadlineCategory === "today" || t.isUrgent)).length;
  const weekTasks = roleTasks.filter((t) => !t.completed && (t.deadlineCategory === "7days" || t.deadlineCategory === "3days")).length;
  const taskProgress = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  const chips = [
    { key: "today", label: "আজকের কাজ", count: todayActionTasks, dot: "bg-amber-500", on: "border-amber-500 bg-amber-500/10 text-amber-700 dark:text-amber-300 ring-1 ring-amber-500/40", num: "text-amber-600 dark:text-amber-400" },
    { key: "not_done", label: "কাজ হয় নাই", count: notDoneTasks, dot: "bg-rose-500", on: "border-rose-500 bg-rose-500/10 text-rose-700 dark:text-rose-300 ring-1 ring-rose-500/40", num: "text-rose-600 dark:text-rose-400" },
    { key: "week", label: "৭ দিন", count: weekTasks, dot: "bg-purple-500", on: "border-purple-500 bg-purple-500/10 text-purple-700 dark:text-purple-300 ring-1 ring-purple-500/40", num: "text-purple-600 dark:text-purple-400" },
    { key: "approved", label: "সম্পন্ন", count: completedTasks, dot: "bg-emerald-500", on: "border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 ring-1 ring-emerald-500/40", num: "text-emerald-600 dark:text-emerald-400" },
  ];
  const onChip = (key) => {
    if (key === "approved") { setTaskSectionTab("approved"); setStatusColorFilter("all"); return; }
    setTaskSectionTab("pending");
    setStatusColorFilter(statusColorFilter === key ? "all" : key);
  };

  const tabBtn = (active, activeCls) =>
    `px-3 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${active ? `bg-white dark:bg-[#18181b] shadow-2xs ${activeCls}` : "text-stone-500 hover:text-zinc-900 dark:hover:text-white"}`;

  return (
    <div className="space-y-6">
      {/* হেডার */}
      <div className="page-header" style={{ justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <div className="page-icon">{deptObj?.icon && <deptObj.icon size={22} />}</div>
          <div>
            <h2 className="page-title">{deptObj?.name || "Creative IT"}</h2>
            <p className="page-sub">{deptObj?.title || "Video Editor, Graphic Design & Videographer Studio"}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => setShowAddFileModal(true)} className="px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer">
            <Plus className="h-3.5 w-3.5" /><span>ফাইল জমা দিন</span>
          </button>
          <button type="button" onClick={() => setShowAddTaskModal(true)} className="px-3.5 py-1.5 rounded-lg bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-white dark:text-zinc-950 text-xs font-semibold flex items-center gap-1.5 cursor-pointer">
            <Zap className="h-3.5 w-3.5 text-amber-500 fill-amber-500" /><span>নতুন অ্যাসাইনমেন্ট (অটোমেশন)</span>
          </button>
        </div>
      </div>

      {/* রোল ফিল্টার */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
        <span className="text-[11px] font-studio-mono uppercase text-stone-400 mr-1 shrink-0 font-medium">স্টুডিও রোল:</span>
        {[{ id: "all", label: "সবার কাজ (All)" }, ...ROLE_LIST].map((m) => (
          <button key={m.id} type="button" onClick={() => setStudioRole(m.id)}
            className={`px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap transition-all cursor-pointer ${studioRole === m.id ? "bg-zinc-900 text-white dark:bg-white dark:text-zinc-950" : "bg-white dark:bg-zinc-900 text-stone-600 dark:text-zinc-400 border border-stone-200/70 dark:border-zinc-800"}`}>
            {m.label}
          </button>
        ))}
      </div>

      {/* অগ্রগতি + স্ট্যাটাস চিপ */}
      <section className="space-y-4">
        <div className={`${CARD} p-4 sm:p-5`}>
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="flex items-baseline gap-1">
                <span className="text-3xl sm:text-4xl font-bold font-studio-mono text-zinc-950 dark:text-white">{fmt2(completedTasks)}</span>
                <span className="text-lg text-stone-400 dark:text-zinc-500 font-light font-studio-mono">/{fmt2(totalTasks)}</span>
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-zinc-900 dark:text-white">প্রোডাকশন অগ্রগতি</span>
                  <span className="text-[10px] font-studio-mono px-1.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-semibold border border-emerald-500/20">{taskProgress}% সম্পন্ন</span>
                </div>
                <div className="h-1.5 w-36 sm:w-48 bg-stone-100 dark:bg-zinc-800 rounded-full overflow-hidden">
                  <div className="h-full bg-emerald-500 rounded-full transition-all duration-300" style={{ width: `${taskProgress}%` }} />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              {chips.map((c) => {
                const active = c.key === "approved" ? taskSectionTab === "approved" : statusColorFilter === c.key && taskSectionTab === "pending";
                return (
                  <button key={c.key} type="button" onClick={() => onChip(c.key)}
                    className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between gap-2.5 ${active ? c.on : "border-stone-200/70 dark:border-zinc-800/80 bg-stone-50/50 dark:bg-zinc-900/50 text-stone-700 dark:text-zinc-300"}`}>
                    <div className="flex items-center gap-1.5"><span className={`h-2 w-2 rounded-full ${c.dot}`} /><span className="font-medium text-[11px]">{c.label}</span></div>
                    <span className={`font-bold font-studio-mono ${c.num}`}>{c.count}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* টিম ওয়ার্কলোড — বসের জন্য */}
        {studioRole === "all" && (
          <div className={`${CARD} p-5`}>
            <h3 className="text-sm font-bold text-zinc-950 dark:text-white flex items-center gap-2 mb-3"><Users className="h-4 w-4 text-stone-400" /> টিম ওয়ার্কলোড (কে কতটা করছে)</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {ROLE_LIST.map((r) => {
                const list = combinedTasks.filter((t) => t.assignee === r.id);
                const done = list.filter((t) => t.completed).length;
                const urgent = list.filter((t) => !t.completed && (t.isUrgent || t.deadlineCategory === "today")).length;
                const pct = list.length ? Math.round((done / list.length) * 100) : 0;
                return (
                  <button key={r.id} type="button" onClick={() => setStudioRole(r.id)} className="text-left p-3 rounded-xl border border-stone-200/60 dark:border-zinc-800/80 bg-stone-50/50 dark:bg-zinc-900/40 cursor-pointer">
                    <div className="flex items-center justify-between text-xs font-semibold text-zinc-900 dark:text-white">
                      <span>{r.label}</span><span className="font-studio-mono">{done}/{list.length}</span>
                    </div>
                    <div className="h-1.5 mt-2 bg-stone-200/70 dark:bg-zinc-800 rounded-full overflow-hidden"><div className={`h-full ${r.bar}`} style={{ width: `${pct}%` }} /></div>
                    <div className="flex items-center justify-between mt-1.5 text-[10px] text-stone-500">
                      <span>{pct}% সম্পন্ন</span>
                      {urgent > 0 && <span className="text-amber-600 dark:text-amber-400 font-semibold flex items-center gap-1"><AlertCircle className="h-3 w-3" />আজ জরুরি: {urgent}</span>}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* কাজের তালিকা */}
        <div className={`${CARD} p-5 space-y-4`}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-stone-100 dark:border-zinc-800/80">
            <h3 className="text-sm font-bold text-zinc-950 dark:text-white flex items-center gap-2">
              <Clapperboard className="h-4 w-4 text-stone-400" />
              <span>{studioRole === "video_editor" ? "ভিডিও এডিটিং কাজের হাব" : "স্টুডিও কাজের হাব"}</span>
              <span className="text-xs font-normal text-stone-400">({roleTasks.length} টি অ্যাসাইনমেন্ট)</span>
            </h3>
            <div className="flex items-center gap-2 flex-wrap">
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-stone-400" />
                <input value={taskSearch} onChange={(e) => setTaskSearch(e.target.value)} placeholder="কাজ খুঁজুন..." className="pl-8 pr-3 py-1 rounded-lg border border-stone-200 dark:border-zinc-800 bg-stone-50/50 dark:bg-zinc-900 text-xs text-zinc-900 dark:text-white w-40" />
              </div>
              <div className="flex items-center p-1 rounded-xl bg-stone-100 dark:bg-zinc-900 text-xs font-semibold shrink-0">
                <button type="button" onClick={() => { setTaskSectionTab("pending"); setStatusColorFilter("all"); }} className={tabBtn(taskSectionTab === "pending", "text-zinc-950 dark:text-white")}>
                  <Hourglass className="h-3.5 w-3.5 text-amber-500" /><span>চলমান ও পেন্ডিং ({pendingTasks.length})</span>
                </button>
                <button type="button" onClick={() => { setTaskSectionTab("approved"); setStatusColorFilter("all"); }} className={tabBtn(taskSectionTab === "approved", "text-emerald-600 dark:text-emerald-400")}>
                  <FileCheck className="h-3.5 w-3.5 text-emerald-500" /><span>সম্পন্ন ({approvedTasks.length})</span>
                </button>
              </div>
            </div>
          </div>

          {filteredTasks.length === 0 ? (
            <div className="p-8 text-center rounded-xl bg-stone-50/50 dark:bg-zinc-900/40 border border-stone-200/40 dark:border-zinc-800/60">
              <p className="text-xs text-stone-400 font-medium">{taskSectionTab === "approved" ? "কোনো কাজ এখনো সম্পন্ন তালিকায় জমা হয়নি।" : "এই ফিল্টারে কোনো পেন্ডিং কাজ পাওয়া যায়নি।"}</p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredTasks.map((task) => {
                const meta = getMeta(task);
                const open = !!expandedScripts[task.id];
                const canEdit = !task.isFromDb || task.studioId;
                return (
                  <div key={task.id} className={`p-3.5 sm:p-4 rounded-xl border transition-all ${meta.border} bg-white dark:bg-[#18181b]/80 border-stone-200/60 dark:border-zinc-800/80`}>
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        <button type="button" onClick={() => toggleTask(task)}
                          className={`mt-0.5 h-[18px] w-[18px] rounded-md border flex items-center justify-center transition-all cursor-pointer shrink-0 ${task.completed ? "bg-emerald-600 border-emerald-600 text-white" : "border-stone-300 dark:border-zinc-600 bg-white dark:bg-zinc-800"}`}>
                          {task.completed && <Check className="h-3 w-3 stroke-[3]" />}
                        </button>

                        <div className="min-w-0 space-y-1.5 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span onClick={() => toggleTask(task)} className={`text-sm font-semibold cursor-pointer ${task.completed ? "line-through text-stone-400 font-normal" : "text-zinc-950 dark:text-white"}`}>{task.title}</span>
                            <span className={`text-[10px] font-studio-mono px-2 py-0.5 rounded-full border font-semibold ${meta.cls}`}>{meta.text}</span>
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-stone-100 dark:bg-zinc-800 text-stone-600 dark:text-zinc-400 font-medium">{task.assigneeName}</span>
                            {task.referenceVideoUrl && (
                              <a href={task.referenceVideoUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-600 dark:text-blue-400 text-[10px] font-medium">
                                <Film className="h-2.5 w-2.5" /><span>রেফারেন্স ↗</span>
                              </a>
                            )}
                            {task.scriptText && (
                              <button type="button" onClick={() => setExpandedScripts((p) => ({ ...p, [task.id]: !p[task.id] }))} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-700 dark:text-amber-300 text-[10px] font-medium cursor-pointer">
                                <FileText className="h-2.5 w-2.5 text-amber-500" /><span>{open ? "স্ক্রিপ্ট লুকান ▲" : "স্ক্রিপ্ট পড়ুন ও কপি করুন ▼"}</span>
                              </button>
                            )}
                          </div>

                          {task.notes && <p className="text-xs text-stone-600 dark:text-zinc-400 leading-relaxed"><strong className="text-zinc-800 dark:text-zinc-300 font-medium">নির্দেশনা:</strong> {task.notes}</p>}

                          {(task.location || task.gearInfo) && (
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-stone-500 pt-0.5">
                              {task.location && <span className="flex items-center gap-1 text-stone-600 dark:text-zinc-300 font-medium"><MapPin className="h-3 w-3 text-stone-400" />{task.location}</span>}
                              {task.shootTime && <span>• {task.shootTime}</span>}
                              {task.gearInfo && <span>🎥 {task.gearInfo}</span>}
                            </div>
                          )}

                          {task.scriptText && open && (
                            <div className="mt-2 p-3 rounded-xl bg-stone-50/80 dark:bg-zinc-900/80 border border-stone-200/80 dark:border-zinc-800 space-y-2">
                              <div className="flex items-center justify-between text-[11px] font-semibold text-stone-700 dark:text-zinc-300 pb-1.5 border-b border-stone-200/60 dark:border-zinc-800">
                                <span>সম্পূর্ণ স্ক্রিপ্ট / ভয়েসওভার:</span>
                                <button type="button" onClick={() => copyText(task.id, task.scriptText)} className="px-2.5 py-0.5 rounded-md bg-white dark:bg-zinc-800 border border-stone-200 dark:border-zinc-700 text-zinc-900 dark:text-white text-[10px] font-medium flex items-center gap-1 cursor-pointer">
                                  {copiedTaskId === task.id ? (<><CheckCheck className="h-3 w-3 text-emerald-600" /><span className="text-emerald-600 font-semibold">কপি হয়েছে!</span></>) : (<><Copy className="h-3 w-3" /><span>কপি করুন</span></>)}
                                </button>
                              </div>
                              <pre className="text-xs font-sans text-stone-700 dark:text-zinc-300 whitespace-pre-wrap leading-relaxed">{task.scriptText}</pre>
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
                        <span className="font-studio-mono text-[11px] text-stone-400 font-medium">{task.dueDate}</span>
                        <div className="flex items-center gap-1">
                          {task.completed ? (
                            <button type="button" onClick={() => revertTaskToPending(task)} className="px-2 py-0.5 rounded-lg text-[10px] font-semibold bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/20 cursor-pointer flex items-center gap-1"><RotateCcw className="h-2.5 w-2.5" /><span>রিভার্ট</span></button>
                          ) : (
                            <button type="button" onClick={() => cycleTaskStatus(task)} className="px-2 py-0.5 rounded-lg text-[10px] font-medium bg-stone-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 cursor-pointer">স্ট্যাটাস ↺</button>
                          )}
                          {canEdit && (
                            <button type="button" onClick={() => setEditingTask(task)} className="px-2 py-0.5 rounded-lg text-[10px] font-medium bg-stone-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 cursor-pointer flex items-center gap-1"><Pencil className="h-2.5 w-2.5" /><span>এডিট</span></button>
                          )}
                          {isBoss && (
                            <button type="button" onClick={() => handleDeleteTask(task)} className="p-1 text-stone-400 hover:text-rose-600 cursor-pointer" title="কাজ ডিলিট করুন"><Trash2 className="h-3 w-3" /></button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* ফাইল ও ডেলিভারেবলস */}
      <section>
        <div className={`${CARD} p-5 space-y-4`}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-stone-100 dark:border-zinc-800/80">
            <div>
              <h3 className="text-sm font-bold text-zinc-950 dark:text-white flex items-center gap-2">
                <span>প্রোডাকশন ফাইলস ও ডেলিভারেবলস</span>
                <span className="text-xs font-normal text-stone-400">({displayFiles.length} টি ফাইল)</span>
              </h3>
              <p className="text-[11px] text-stone-400 mt-0.5">রিভিউ অপেক্ষায়: <b className="text-amber-600">{reviewCount}</b> • সংশোধন চলছে: <b className="text-rose-600">{revisionCount}</b> • অ্যাপ্রুভড: <b className="text-emerald-600">{roleFiles.length - reviewCount - revisionCount}</b></p>
            </div>
            <div className="flex items-center p-1 rounded-xl bg-stone-100 dark:bg-zinc-900 text-xs font-semibold shrink-0">
              <button type="button" onClick={() => setFileSectionTab("pending")} className={tabBtn(fileSectionTab === "pending", "text-zinc-950 dark:text-white")}><Hourglass className="h-3.5 w-3.5 text-amber-500" /><span>পেন্ডিং ফাইল ({pendingFiles.length})</span></button>
              <button type="button" onClick={() => setFileSectionTab("approved")} className={tabBtn(fileSectionTab === "approved", "text-emerald-600 dark:text-emerald-400")}><FileCheck className="h-3.5 w-3.5 text-emerald-500" /><span>অ্যাপ্রুভড ফাইল ({approvedFiles.length})</span></button>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <span className="text-stone-400 text-[11px]">{fileSectionTab === "pending" ? "⏳ এই ফাইলগুলো রিভিউ বা সংশোধনে আছে।" : "🏆 এই ফাইলগুলো হেড দ্বারা অ্যাপ্রুভড ও ফাইনাল।"}</span>
            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-stone-400" />
                <input value={fileSearch} onChange={(e) => setFileSearch(e.target.value)} placeholder="ফাইল খুঁজুন..." className="pl-8 pr-3 py-1 rounded-lg border border-stone-200 dark:border-zinc-800 bg-stone-50/50 dark:bg-zinc-900 text-xs text-zinc-900 dark:text-white w-36 sm:w-44" />
              </div>
              <select value={fileTypeFilter} onChange={(e) => setFileTypeFilter(e.target.value)} className="px-2.5 py-1 rounded-lg border border-stone-200 dark:border-zinc-800 bg-stone-50/50 dark:bg-zinc-900 text-xs text-zinc-900 dark:text-white">
                <option value="all">সব টাইপ</option><option value="video">ভিডিও (.mp4)</option><option value="project">প্রজেক্ট (.prproj/.ai)</option><option value="image">ইমেজ (.psd)</option><option value="folder">ড্রাইভ ফোল্ডার</option>
              </select>
            </div>
          </div>

          {(fileSectionTab === "pending" ? pendingFiles : approvedFiles).length === 0 && (
            <div className="p-8 text-center text-xs text-stone-400 rounded-xl bg-stone-50/50 dark:bg-zinc-900/40 border border-stone-200/40 dark:border-zinc-800/60">কোনো ফাইল পাওয়া যায়নি।</div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {(fileSectionTab === "pending" ? pendingFiles : approvedFiles).map((file) => {
              const Icon = file.fileType === "video" ? Film : file.fileType === "project" ? FileCode : file.fileType === "folder" ? HardDrive : ImageIcon;
              const iconCls = file.fileType === "video" ? "text-blue-500" : file.fileType === "project" ? "text-purple-500" : file.fileType === "folder" ? "text-amber-500" : "text-emerald-500";
              const stCls = file.status === "approved" ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20" : file.status === "needs_revision" ? "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20" : "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20";
              return (
                <div key={file.id} className="p-4 rounded-xl bg-stone-50/50 dark:bg-zinc-900/40 border border-stone-200/60 dark:border-zinc-800/80 flex flex-col justify-between space-y-3">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <div className="h-7 w-7 rounded-lg bg-white dark:bg-zinc-800 flex items-center justify-center shrink-0 border border-stone-200/60 dark:border-zinc-700/60"><Icon className={`h-3.5 w-3.5 ${iconCls}`} /></div>
                        <div>
                          <span className="font-studio-mono text-[10px] uppercase text-stone-400 block leading-tight">{file.fileFormat} • {file.fileSize}</span>
                          <span className="font-studio-mono text-[11px] font-semibold text-zinc-900 dark:text-white break-all">{file.fileName}</span>
                        </div>
                      </div>
                      <span className={`text-[10px] font-studio-mono uppercase px-2 py-0.5 rounded-full border font-semibold shrink-0 ${stCls}`}>{file.status === "approved" ? "অ্যাপ্রুভড" : file.status === "needs_revision" ? "সংশোধন" : "রিভিউ"}</span>
                    </div>
                    <h4 className="text-xs font-semibold text-zinc-950 dark:text-white mt-2">{file.title}</h4>
                    {file.notes && <p className="text-[11px] text-stone-500 dark:text-zinc-400 mt-1 leading-relaxed">{file.notes}</p>}
                  </div>

                  <div className="pt-2 border-t border-stone-200/50 dark:border-zinc-800/60 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-1.5 text-[10px] text-stone-400"><span>{file.ownerName}</span><span>•</span><span>{file.uploadedAt}</span></div>
                    <div className="flex items-center gap-1">
                      {isBoss && file.status !== "approved" && (
                        <>
                          <button type="button" onClick={() => setFileStatus(file.id, "needs_revision")} className="px-2 py-0.5 rounded-md bg-rose-500/10 text-rose-700 dark:text-rose-300 border border-rose-500/20 text-[10px] font-semibold cursor-pointer">সংশোধন চাই</button>
                          <button type="button" onClick={() => setFileStatus(file.id, "approved")} className="px-2 py-0.5 rounded-md bg-emerald-600 text-white text-[10px] font-semibold flex items-center gap-1 cursor-pointer"><Check className="h-2.5 w-2.5 stroke-[3]" /><span>অ্যাপ্রুভ</span></button>
                        </>
                      )}
                      {isBoss && file.status === "approved" && (
                        <button type="button" onClick={() => setFileStatus(file.id, "ready_for_review")} className="px-2 py-0.5 rounded-md bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/20 text-[10px] font-semibold flex items-center gap-1 cursor-pointer"><RotateCcw className="h-2.5 w-2.5" /><span>রিভার্ট</span></button>
                      )}
                      <button type="button" onClick={() => setEditingFile(file)} className="px-2 py-0.5 rounded-md bg-stone-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 text-[10px] font-medium flex items-center gap-1 cursor-pointer"><Pencil className="h-2.5 w-2.5" /><span>এডিট</span></button>
                      <a href={file.driveUrl} target="_blank" rel="noreferrer" className="px-2 py-0.5 rounded-md bg-stone-100 dark:bg-zinc-800 text-zinc-900 dark:text-white text-[10px] font-medium flex items-center gap-1"><ExternalLink className="h-2.5 w-2.5" /><span>ড্রাইভ</span></a>
                      {isBoss && <button type="button" onClick={() => deleteFile(file.id)} className="p-1 text-stone-400 hover:text-rose-600 cursor-pointer"><Trash2 className="h-3 w-3" /></button>}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* নতুন কাজ মোডাল */}
      {showAddTaskModal && (
        <Modal wide onClose={() => setShowAddTaskModal(false)}
          title="⚡ স্মার্ট অটোমেশন — নতুন কাজ বুঝিয়ে দিন"
          subtitle="প্রিসেটে ক্লিক করলে রেফারেন্স, স্ক্রিপ্ট ও সময় অটোমেটিক পূরণ হবে।"
          footer={<>
            <button type="button" onClick={() => setShowAddTaskModal(false)} className="px-3.5 py-1.5 rounded-lg text-stone-600 cursor-pointer text-xs">বাতিল</button>
            <button type="submit" form="studio-add-task-form" className={BTN_DARK}>কাজ অ্যাসাইন করুন</button>
          </>}>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {PRESETS.map((p) => (
              <button key={p.key} type="button" onClick={() => applyPreset(p)} className={`p-2 rounded-lg bg-stone-50 dark:bg-zinc-900 border ${p.border} text-left cursor-pointer`}>
                <span className="text-xs font-bold block text-zinc-900 dark:text-white">{p.label}</span>
                <span className="text-[10px] text-stone-400 block">{p.sub}</span>
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {TIMEFRAMES.map((tf) => (
              <button key={tf.id} type="button" onClick={() => applyTimeframe(tf)}
                className={`py-2 px-2 rounded-xl border font-semibold cursor-pointer ${form.category === tf.id ? "border-amber-500 bg-amber-500/10 text-amber-700 dark:text-amber-300" : "border-stone-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-900 text-stone-700 dark:text-zinc-300"}`}>{tf.label}</button>
            ))}
          </div>

          <form id="studio-add-task-form" onSubmit={handleAddTask} className="space-y-3">
            <div><Lbl>কাজের শিরোনাম / নাম *</Lbl><input required value={form.title} onChange={(e) => setF({ title: e.target.value })} placeholder="যেমন: নতুন ঈদ ক্যাম্পেইনের রিলস এডিটিং" className={INPUT} /></div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div><Lbl>কাকে দায়িত্ব দিচ্ছেন *</Lbl>
                <select value={form.assignee} onChange={(e) => setF({ assignee: e.target.value })} className={INPUT}>
                  <option value="video_editor">🎬 ভিডিও এডিটর</option><option value="designer">🎨 গ্রাফিক ডিজাইনার</option><option value="videographer">📹 সিনেমাটোগ্রাফার / শুটার</option>
                </select>
              </div>
              <div><Lbl>সময়সীমা</Lbl><input value={form.due} onChange={(e) => setF({ due: e.target.value })} placeholder="যেমন: আজকের ভেতর (Today)" className={INPUT} /></div>
            </div>
            <div><Lbl>🎥 রেফারেন্স ভিডিও লিংক</Lbl><input type="url" value={form.ref} onChange={(e) => setF({ ref: e.target.value })} placeholder="https://youtube.com/shorts/..." className={INPUT} /></div>
            <div><Lbl>📝 স্ক্রিপ্ট বা ভয়েসওভার টেক্সট</Lbl><textarea rows={4} value={form.script} onChange={(e) => setF({ script: e.target.value })} placeholder="পুরো ডায়ালগ বা স্ক্রিপ্ট লিখুন..." className={INPUT} /></div>
            {form.assignee === "videographer" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div><Lbl>শুটিং লোকেশন ও কল টাইম</Lbl><input value={form.location} onChange={(e) => setF({ location: e.target.value })} placeholder="যেমন: ধানমন্ডি লেক, দুপুর ২:৩০" className={INPUT} /></div>
                <div><Lbl>গিয়ার / ক্যামেরা সেটআপ</Lbl><input value={form.gear} onChange={(e) => setF({ gear: e.target.value })} placeholder="যেমন: Sony FX3, 24-70mm" className={INPUT} /></div>
              </div>
            )}
            <div><Lbl>কাজের ব্রিফ ও নোটস</Lbl><textarea rows={2} value={form.notes} onChange={(e) => setF({ notes: e.target.value })} className={INPUT} /></div>
            <label className="flex items-center gap-2 cursor-pointer text-zinc-800 dark:text-zinc-200"><input type="checkbox" checked={form.urgent} onChange={(e) => setF({ urgent: e.target.checked })} /><span>জরুরি কাজ (Urgent Priority)</span></label>
          </form>
        </Modal>
      )}

      {/* কাজ এডিট মোডাল */}
      {editingTask && (
        <Modal onClose={() => setEditingTask(null)} title="কাজের বিবরণ বা স্ট্যাটাস এডিট করুন"
          footer={<>
            <button type="button" onClick={() => setEditingTask(null)} className="px-3.5 py-1.5 rounded-lg text-stone-600 cursor-pointer text-xs">বাতিল</button>
            <button type="submit" form="edit-task-form" className={BTN_DARK}>পরিবর্তন সেভ করুন</button>
          </>}>
          <form id="edit-task-form" onSubmit={handleSaveEditTask} className="space-y-3">
            <div><Lbl>কাজের শিরোনাম</Lbl><input required value={editingTask.title} onChange={(e) => setEditingTask({ ...editingTask, title: e.target.value })} className={INPUT} /></div>
            <div className="grid grid-cols-3 gap-2">
              <button type="button" onClick={() => setEditingTask({ ...editingTask, completed: false, statusState: "not_done" })} className="p-2 rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300 font-semibold cursor-pointer">🔴 কাজ হয় নাই</button>
              <button type="button" onClick={() => setEditingTask({ ...editingTask, completed: false, statusState: undefined, isUrgent: true })} className="p-2 rounded-xl border border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300 font-semibold cursor-pointer">🟡 আজকের কাজ</button>
              <button type="button" onClick={() => setEditingTask({ ...editingTask, completed: true, statusState: "completed" })} className="p-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-semibold cursor-pointer">🟢 সম্পন্ন</button>
            </div>
            <div><Lbl>সময়সীমা</Lbl><input value={editingTask.dueDate || ""} onChange={(e) => setEditingTask({ ...editingTask, dueDate: e.target.value })} className={INPUT} /></div>
            <div><Lbl>🎥 রেফারেন্স ভিডিও লিংক</Lbl><input type="url" value={editingTask.referenceVideoUrl || ""} onChange={(e) => setEditingTask({ ...editingTask, referenceVideoUrl: e.target.value })} className={INPUT} /></div>
            <div><Lbl>📝 স্ক্রিপ্ট বা ভয়েসওভার</Lbl><textarea rows={4} value={editingTask.scriptText || ""} onChange={(e) => setEditingTask({ ...editingTask, scriptText: e.target.value })} className={INPUT} /></div>
            <div><Lbl>সাধারণ নোটস</Lbl><textarea rows={2} value={editingTask.notes || ""} onChange={(e) => setEditingTask({ ...editingTask, notes: e.target.value })} className={INPUT} /></div>
          </form>
        </Modal>
      )}

      {/* ফাইল জমা মোডাল */}
      {showAddFileModal && (
        <Modal onClose={() => setShowAddFileModal(false)} title="নতুন ডেলিভারেবল বা ড্রাইভ লিংক জমা দিন"
          footer={<>
            <button type="button" onClick={() => setShowAddFileModal(false)} className="px-3.5 py-1.5 rounded-lg text-stone-600 cursor-pointer text-xs">বাতিল</button>
            <button type="submit" form="add-file-form" className={BTN_DARK}>ফাইল জমা দিন</button>
          </>}>
          <form id="add-file-form" onSubmit={handleAddFile} className="space-y-3">
            <div><Lbl>কাজের শিরোনাম *</Lbl><input required value={fileForm.title} onChange={(e) => setFF({ title: e.target.value })} placeholder="যেমন: সামার রিলস ফাইনাল রেন্ডার ড্রাফট ৩" className={INPUT} /></div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div><Lbl>ফাইলের নাম *</Lbl><input required value={fileForm.name} onChange={(e) => setFF({ name: e.target.value })} placeholder="Summer_Reels_V3_4K.mp4" className={INPUT} /></div>
              <div><Lbl>ফাইলের ধরন</Lbl>
                <select value={fileForm.type} onChange={(e) => setFF({ type: e.target.value })} className={INPUT}>
                  <option value="video">ভিডিও (.mp4)</option><option value="project">প্রজেক্ট (.prproj / .aep)</option><option value="image">ইমেজ (.psd / .jpg)</option><option value="folder">ড্রাইভ ফোল্ডার</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div><Lbl>ফরম্যাট</Lbl><input value={fileForm.format} onChange={(e) => setFF({ format: e.target.value })} className={INPUT} /></div>
              <div><Lbl>সাইজ</Lbl><input value={fileForm.size} onChange={(e) => setFF({ size: e.target.value })} placeholder="যেমন: 285 MB" className={INPUT} /></div>
            </div>
            <div><Lbl>গুগল ড্রাইভ লিংক *</Lbl><input type="url" required value={fileForm.url} onChange={(e) => setFF({ url: e.target.value })} placeholder="https://drive.google.com/..." className={INPUT} /></div>
            <div><Lbl>নোট বা কমেন্ট</Lbl><textarea rows={2} value={fileForm.notes} onChange={(e) => setFF({ notes: e.target.value })} className={INPUT} /></div>
          </form>
        </Modal>
      )}

      {/* ফাইল এডিট মোডাল */}
      {editingFile && (
        <Modal onClose={() => setEditingFile(null)} title="ফাইল এডিট ও স্ট্যাটাস পরিবর্তন"
          footer={<>
            <button type="button" onClick={() => setEditingFile(null)} className="px-3.5 py-1.5 rounded-lg text-stone-600 cursor-pointer text-xs">বাতিল</button>
            <button type="submit" form="edit-file-form" className={BTN_DARK}>পরিবর্তন সেভ করুন</button>
          </>}>
          <form id="edit-file-form" onSubmit={handleSaveEditFile} className="space-y-3">
            <div><Lbl>ফাইলের শিরোনাম</Lbl><input required value={editingFile.title} onChange={(e) => setEditingFile({ ...editingFile, title: e.target.value })} className={INPUT} /></div>
            <div className="grid grid-cols-3 gap-2">
              <button type="button" onClick={() => setEditingFile({ ...editingFile, status: "ready_for_review" })} className={`p-2 rounded-xl border font-semibold cursor-pointer ${editingFile.status === "ready_for_review" ? "ring-2 ring-amber-500" : ""} border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300`}>⏳ রিভিউ পেন্ডিং</button>
              <button type="button" onClick={() => setEditingFile({ ...editingFile, status: "needs_revision" })} className={`p-2 rounded-xl border font-semibold cursor-pointer ${editingFile.status === "needs_revision" ? "ring-2 ring-rose-500" : ""} border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300`}>⚠️ সংশোধন</button>
              <button type="button" onClick={() => setEditingFile({ ...editingFile, status: "approved" })} className={`p-2 rounded-xl border font-semibold cursor-pointer ${editingFile.status === "approved" ? "ring-2 ring-emerald-500" : ""} border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300`}>🏆 অ্যাপ্রুভড</button>
            </div>
            <div><Lbl>ড্রাইভ লিংক</Lbl><input type="url" required value={editingFile.driveUrl} onChange={(e) => setEditingFile({ ...editingFile, driveUrl: e.target.value })} className={INPUT} /></div>
            <div><Lbl>রিভিউ নোটস</Lbl><textarea rows={2} value={editingFile.notes || ""} onChange={(e) => setEditingFile({ ...editingFile, notes: e.target.value })} className={INPUT} /></div>
          </form>
        </Modal>
      )}
    </div>
  );
}