import { doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";
import { auth, db } from "./firebase.js";
import { getUserMoods } from "./moodService.js";
import { getUserJournals } from "./journalService.js";
import { getUserReflections } from "./reflectionService.js";
import { getPublishedBlogs, getUserBlogReads } from "./blogService.js";
import { getUserAskHistory } from "./askHistoryService.js";
import { encryptText, decryptText, isEncryptedValue, isVaultUnlocked, VaultLockedError } from "../utils/crypto.js";
import { hasSunnahStep, isSunnahStepPracticed } from "../utils/sunnahStep.js";

const REMOTE_API_URL = "https://qalb-sense-mvp.onrender.com";

async function postWeeklyDigest(baseUrl, payload, timeoutMs = 45000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const headers = { "Content-Type": "application/json" };
    try {
      const token = await auth.currentUser?.getIdToken();
      if (token) headers.Authorization = `Bearer ${token}`;
    } catch {
      // Let server respond 401 cleanly if token retrieval fails.
    }

    const res = await fetch(`${baseUrl}/api/weekly-digest`, {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      const err = new Error(errData?.error || errData?.details || `Server returned ${res.status}`);
      err.status = res.status;
      throw err;
    }

    return await res.json();
  } catch (err) {
    if (err?.name === "AbortError") {
      throw new Error("Weekly reflection took too long to respond. Please try again.");
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchWeeklyDigestWithFallback(context) {
  const configuredUrl = import.meta.env.VITE_API_URL;
  const isLocalhost =
    typeof window !== "undefined" &&
    (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1");

  const callWithRetry = async (baseUrl) => {
    try {
      return await postWeeklyDigest(baseUrl, context, 45000);
    } catch (err) {
      if (!err.status || err.status >= 502) {
        await new Promise((r) => setTimeout(r, 2500));
        return await postWeeklyDigest(baseUrl, context, 45000);
      }
      throw err;
    }
  };

  if (configuredUrl) {
    return await callWithRetry(configuredUrl);
  }

  if (isLocalhost) {
    try {
      return await postWeeklyDigest("http://localhost:5000", context, 6000);
    } catch (localErr) {
      console.warn("Local weekly digest server unavailable, falling back to remote:", localErr.message);
    }
  }

  try {
    return await callWithRetry(REMOTE_API_URL);
  } catch (err) {
    if (err?.message === "Failed to fetch" || err?.name === "TypeError") {
      throw new Error("Could not reach the weekly reflection server. Please check your internet connection and try again.");
    }
    throw err;
  }
}

const isLockedPlaceholder = (val) => typeof val === "string" && val.startsWith("🔒");

function toMillis(ts) {
  if (!ts) return 0;
  if (typeof ts.toMillis === "function") return ts.toMillis();
  if (typeof ts.seconds === "number") return ts.seconds * 1000;
  if (typeof ts._seconds === "number") return ts._seconds * 1000;
  if (typeof ts === "number") return ts < 1e12 ? ts * 1000 : ts;
  const parsed = new Date(ts).getTime();
  return Number.isFinite(parsed) ? parsed : 0;
}

function buildTopMoods(moodDocs = [], reflectionDocs = []) {
  const counts = {};
  for (const m of moodDocs) {
    const label = m.mood || m.coreState;
    if (label && !isLockedPlaceholder(label)) {
      counts[label] = (counts[label] || 0) + 1;
    }
  }
  for (const r of reflectionDocs) {
    if (r.mood && !isLockedPlaceholder(r.mood)) {
      counts[r.mood] = (counts[r.mood] || 0) + 1;
    }
  }
  return Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([mood, count]) => ({ mood, count }));
}

const QA_THEME_FALLBACK_RULES = [
  { label: "Anxiety & Overthinking", rx: /\b(anxi|worry|overthink|future|panic|uncertain)\b/i },
  { label: "Softening the Heart & Dhikr", rx: /\b(soften|hard heart|numb|dhikr|remembrance|quran)\b/i },
  { label: "Tawbah & Returning to Prayer", rx: /\b(guilt|shame|sin|repent|tawbah|forgive|pray|salah)\b/i },
  { label: "Grief, Loss & Patience", rx: /\b(grief|sad|tears|loss|calamity|patience|sabr|pain)\b/i },
  { label: "Anger & Family Gentleness", rx: /\b(anger|angry|temper|family|spouse|parent|kind)\b/i },
  { label: "Burnout & Steady Steps", rx: /\b(burnout|exhaust|tired|consisten|habit)\b/i },
  { label: "Envy, Comparison & Peace", rx: /\b(envy|jealous|compare|hasad|peace|sakinah|sleep|night)\b/i },
];

function extractQAThemes(qaList = []) {
  const counts = {};
  for (const item of qaList) {
    const itemTopics = Array.isArray(item.topics) && item.topics.length > 0
      ? item.topics
      : QA_THEME_FALLBACK_RULES.filter((r) => r.rx.test(item.question || "")).map((r) => r.label);
    for (const t of itemTopics) {
      if (t) counts[t] = (counts[t] || 0) + 1;
    }
  }
  return Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([theme]) => theme);
}

async function getSunnahQAHistory(userId, sevenDaysAgo) {
  try {
    if (!userId) {
      return { allQAs: [], weeklySunnahQAs: [], earlierSunnahQAs: [], sunnahQAThemes: [] };
    }
    const stored = await getUserAskHistory(userId, { maxItems: 60 });
    const mergedMap = new Map();
    for (const item of stored) {
      const qText = String(item?.question || "").trim();
      if (!qText || isLockedPlaceholder(qText) || mergedMap.has(qText)) continue;
      mergedMap.set(qText, {
        question: qText,
        askedAt: item.askedAt || Date.now(),
        ayahSource: item.ayahSource || item.verifiedAyah?.source || "",
        sources: Array.isArray(item.sources)
          ? item.sources.map((s) => (typeof s === "string" ? s : s?.source)).filter(Boolean).slice(0, 3)
          : [],
        topics: Array.isArray(item.topics) && item.topics.length > 0
          ? item.topics
          : Array.isArray(item.sources)
          ? Array.from(new Set(item.sources.map((s) => s?.theme).filter(Boolean))).slice(0, 2)
          : [],
      });
    }
    const allQAs = [...mergedMap.values()].sort((a, b) => toMillis(b.askedAt) - toMillis(a.askedAt));
    const weeklySunnahQAs = allQAs.filter((q) => toMillis(q.askedAt) >= sevenDaysAgo);
    const earlierSunnahQAs = weeklySunnahQAs.length === 0 ? allQAs.slice(0, 5) : [];
    const themePool = weeklySunnahQAs.length > 0 ? weeklySunnahQAs : earlierSunnahQAs;
    return {
      allQAs,
      weeklySunnahQAs,
      earlierSunnahQAs,
      sunnahQAThemes: extractQAThemes(themePool),
    };
  } catch {
    return { allQAs: [], weeklySunnahQAs: [], earlierSunnahQAs: [], sunnahQAThemes: [] };
  }
}

export function getCurrentWeekKey() {
  const now = new Date();
  const startOfYear = new Date(now.getFullYear(), 0, 1);
  const days = Math.floor((now - startOfYear) / (24 * 60 * 60 * 1000));
  const weekNum = Math.ceil((days + startOfYear.getDay() + 1) / 7);
  return `${now.getFullYear()}-W${String(weekNum).padStart(2, "0")}`;
}

/**
 * Retrieval ("R") layer: gathers last 7 days of moods, reflections, Sunnah actions,
 * and Tazkiyah blog reading progress, then retrieves the best unread essay(s) to recommend.
 */
export async function retrieveWeeklyContext(userId) {
  const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;

  const [allMoods, allJournals, allReflections, blogReads, allBlogs] = await Promise.all([
    getUserMoods(userId).catch(() => []),
    getUserJournals(userId).catch(() => []),
    getUserReflections(userId).catch(() => []),
    getUserBlogReads(userId).catch(() => []),
    getPublishedBlogs().catch(() => []),
  ]);

  const vaultLocked =
    allMoods.some((m) => isLockedPlaceholder(m.mood)) ||
    allJournals.some((j) => isLockedPlaceholder(j.content)) ||
    allReflections.some((r) => isLockedPlaceholder(r.text) || isLockedPlaceholder(r.mood));

  const weeklyMoods = allMoods.filter((m) => toMillis(m.timestamp || m.createdAt) >= sevenDaysAgo);
  const weeklyJournals = allJournals
    .filter((j) => toMillis(j.timestamp || j.createdAt) >= sevenDaysAgo)
    .sort((a, b) => toMillis(b.timestamp || b.createdAt) - toMillis(a.timestamp || a.createdAt));
  const weeklyReflections = allReflections.filter((r) => toMillis(r.timestamp || r.createdAt) >= sevenDaysAgo);
  const weeklyReads = blogReads.filter((b) => toMillis(b.readAt) >= sevenDaysAgo);

  // Deduplicate journals that already have a matching reflection saved from "Reflect with QalbSense"
  const reflectionJournalSet = new Set(
    weeklyReflections
      .map((r) => String(r.journalContent || "").trim().toLowerCase())
      .filter((t) => t && !isLockedPlaceholder(t))
  );
  const standaloneWeeklyJournals = weeklyJournals.filter((j) => {
    const norm = String(j.content || "").trim().toLowerCase();
    if (!norm || isLockedPlaceholder(norm)) return false;
    return !reflectionJournalSet.has(norm);
  });

  const topMoods = buildTopMoods(weeklyMoods, weeklyReflections);
  const earlierTopMoods = topMoods.length === 0 && allMoods.length + allReflections.length > 0
    ? buildTopMoods(allMoods, allReflections)
    : [];

  const { allQAs, weeklySunnahQAs, earlierSunnahQAs, sunnahQAThemes } = await getSunnahQAHistory(userId, sevenDaysAgo);

  const stepsOfferedCount = weeklyReflections.filter(hasSunnahStep).length;
  const practicedCount = weeklyReflections.filter(isSunnahStepPracticed).length;
  const readSlugsAllTime = new Set(blogReads.map((b) => b.slug));

  const unreadBlogs = allBlogs.filter((b) => !readSlugsAllTime.has(b.slug));
  const candidatePool = unreadBlogs.length > 0 ? unreadBlogs : allBlogs;

  const topMoodNames = topMoods.map((m) => m.mood.toLowerCase());
  const qaBlob = weeklySunnahQAs
    .map((q) => `${q.question} ${(q.topics || []).join(" ")}`)
    .join(" ")
    .toLowerCase();
  const journalBlob = `${weeklyReflections
    .map((r) => `${r.mood || ""} ${r.journalContent || ""}`)
    .join(" ")
    .toLowerCase()} ${standaloneWeeklyJournals
    .map((j) => j.content || "")
    .join(" ")
    .toLowerCase()} ${qaBlob}`;

  const scoredBlogs = candidatePool
    .map((blog) => {
      let score = 0;
      const linked = Array.isArray(blog.linkedMoods) ? blog.linkedMoods : [];
      for (const lm of linked) {
        if (topMoodNames.includes(String(lm).toLowerCase())) score += 4;
      }
      const text = `${blog.title} ${blog.excerpt} ${blog.category} ${(blog.keyTakeaways || []).join(" ")}`.toLowerCase();
      for (const m of topMoodNames) {
        if (text.includes(m)) score += 2;
      }
      if (journalBlob.includes("anxious") || journalBlob.includes("worry") || journalBlob.includes("qalaq")) {
        if (text.includes("sakīnah") || text.includes("qalb") || text.includes("tawakkul")) score += 2;
      }
      if (journalBlob.includes("guilt") || journalBlob.includes("mistake") || journalBlob.includes("prayer")) {
        if (text.includes("tazkiyah") || text.includes("muḥāsabah")) score += 2;
      }
      return { blog, score };
    })
    .sort((a, b) => b.score - a.score);

  const recommendedBlogs = scoredBlogs.slice(0, 2).map((s) => ({
    slug: s.blog.slug,
    title: s.blog.title,
    arabicTitle: s.blog.arabicTitle || "",
    category: s.blog.category || "Tazkiyah",
    readTime: s.blog.readTime || "4 min read",
    excerpt: s.blog.excerpt || "",
    keyTakeaways: (s.blog.keyTakeaways || []).slice(0, 2),
  }));

  const combinedJournalSnippets = [
    ...weeklyReflections
      .filter((r) => r.journalContent && !isLockedPlaceholder(r.journalContent))
      .map((r) => ({
        ts: toMillis(r.timestamp || r.createdAt),
        text: `${r.mood && !isLockedPlaceholder(r.mood) ? `[${r.mood}] ` : ""}${String(r.journalContent || "").slice(0, 140)}`,
      })),
    ...standaloneWeeklyJournals.map((j) => ({
      ts: toMillis(j.timestamp || j.createdAt),
      text: String(j.content || "").slice(0, 140),
    })),
  ]
    .sort((a, b) => b.ts - a.ts)
    .slice(0, 6)
    .map((item) => item.text)
    .filter(Boolean);

  const journalSummary = combinedJournalSnippets.join(" | ");

  return {
    weekKey: getCurrentWeekKey(),
    vaultLocked,
    stats: {
      moodCheckIns: weeklyMoods.length,
      journalEntriesCount: weeklyJournals.length,
      standaloneJournalsCount: standaloneWeeklyJournals.length,
      reflectionsCount: weeklyReflections.length,
      sunnahsPracticed: practicedCount,
      sunnahStepsOffered: stepsOfferedCount,
      sunnahQAsCount: weeklySunnahQAs.length,
      blogsReadThisWeek: weeklyReads.length,
      totalBlogsRead: blogReads.length,
      totalMoodsAllTime: allMoods.length,
      totalJournalsAllTime: allJournals.length,
      totalReflectionsAllTime: allReflections.length,
      totalSunnahQAsAllTime: allQAs.length,
    },
    topMoods,
    earlierTopMoods,
    sunnahQAs: weeklySunnahQAs.slice(0, 10),
    earlierSunnahQAs,
    sunnahQAThemes,
    readThisWeek: weeklyReads.map((b) => ({ slug: b.slug, title: b.title, category: b.category })),
    readSlugs: Array.from(readSlugsAllTime),
    journalSummary,
    candidateBlogs: allBlogs.map((b) => ({
      slug: b.slug,
      title: b.title,
      category: b.category,
      excerpt: b.excerpt,
      linkedMoods: b.linkedMoods || [],
      keyTakeaways: b.keyTakeaways || [],
      sections: b.sections || [],
    })),
    recommendedBlogs,
  };
}

export async function getCachedWeeklyDigest(userId) {
  if (!userId) return null;
  try {
    const weekKey = getCurrentWeekKey();
    const [snap, liveContext] = await Promise.all([
      getDoc(doc(db, "weeklyDigests", `${userId}_${weekKey}`)),
      retrieveWeeklyContext(userId).catch(() => null),
    ]);

    if (!snap.exists()) {
      if (!liveContext) return null;
      const hasAnyActivity =
        (liveContext.stats?.moodCheckIns || 0) > 0 ||
        (liveContext.stats?.journalEntriesCount || 0) > 0 ||
        (liveContext.stats?.reflectionsCount || 0) > 0 ||
        (liveContext.stats?.sunnahQAsCount || 0) > 0 ||
        (liveContext.stats?.totalMoodsAllTime || 0) > 0 ||
        (liveContext.stats?.totalJournalsAllTime || 0) > 0 ||
        (liveContext.stats?.totalSunnahQAsAllTime || 0) > 0;
      if (!hasAnyActivity && !liveContext.vaultLocked) return null;
      return {
        userId,
        weekKey,
        summary: "",
        sunnahQAWrap: "",
        sunnahQAThemes: liveContext.sunnahQAThemes || [],
        stats: liveContext.stats,
        topMoods: liveContext.topMoods,
        earlierTopMoods: liveContext.earlierTopMoods,
        readThisWeek: liveContext.readThisWeek,
        recommendedBlog: liveContext.recommendedBlogs?.[0] || null,
        vaultLocked: liveContext.vaultLocked,
        needsRefresh: true,
      };
    }

    const data = snap.data();
    const summary = data.summary ? await decryptText(data.summary, userId) : "";
    const sunnahQAWrap = data.sunnahQAWrap ? await decryptText(data.sunnahQAWrap, userId) : "";
    let topMoods = data.topMoods || [];
    let vaultLocked = Boolean(liveContext?.vaultLocked) || isLockedPlaceholder(summary);

    if (typeof data.encryptedTopMoods === "string" && isEncryptedValue(data.encryptedTopMoods)) {
      try {
        const decMoods = await decryptText(data.encryptedTopMoods, userId);
        if (decMoods && !isLockedPlaceholder(decMoods)) {
          topMoods = JSON.parse(decMoods);
        } else {
          vaultLocked = true;
        }
      } catch {
        vaultLocked = true;
      }
    }

    const mergedStats = liveContext?.stats || data.stats || {};
    const mergedTopMoods = liveContext?.topMoods?.length ? liveContext.topMoods : topMoods;
    const mergedEarlier = liveContext?.earlierTopMoods || data.earlierTopMoods || [];
    const mergedQaThemes = liveContext?.sunnahQAThemes?.length
      ? liveContext.sunnahQAThemes
      : data.sunnahQAThemes || [];
    const staleCounts =
      liveContext &&
      ((data.stats?.moodCheckIns || 0) !== (liveContext.stats?.moodCheckIns || 0) ||
        (data.stats?.journalEntriesCount || 0) !== (liveContext.stats?.journalEntriesCount || 0) ||
        (data.stats?.reflectionsCount || 0) !== (liveContext.stats?.reflectionsCount || 0) ||
        (data.stats?.sunnahQAsCount || 0) !== (liveContext.stats?.sunnahQAsCount || 0));

    return {
      ...data,
      summary,
      sunnahQAWrap: isLockedPlaceholder(sunnahQAWrap) ? "" : sunnahQAWrap,
      sunnahQAThemes: mergedQaThemes,
      stats: mergedStats,
      topMoods: mergedTopMoods,
      earlierTopMoods: mergedEarlier,
      readThisWeek: liveContext?.readThisWeek || data.readThisWeek || [],
      vaultLocked,
      needsRefresh: Boolean(staleCounts) || !summary,
    };
  } catch (err) {
    console.warn("Could not load cached weekly digest:", err.message);
    return null;
  }
}

/**
 * Generation ("G") layer: sends retrieved weekly context to /api/weekly-digest
 * and caches the result for the current week in Firestore.
 */
export async function generateWeeklyDigest(userId) {
  if (!isVaultUnlocked(userId)) {
    throw new VaultLockedError(
      "Unlock your Sanctuary Vault before generating a weekly reflection so it can be saved encrypted."
    );
  }
  const context = await retrieveWeeklyContext(userId);
  const data = await fetchWeeklyDigestWithFallback(context);

  const encSummary = await encryptText(data.summary, userId);
  const encQaWrap = data.sunnahQAWrap ? await encryptText(data.sunnahQAWrap, userId) : "";
  const encTopMoods = await encryptText(JSON.stringify(context.topMoods || []), userId);
  const firestorePayload = {
    userId,
    weekKey: context.weekKey,
    summary: encSummary,
    sunnahQAWrap: encQaWrap,
    sunnahQAThemes: context.sunnahQAThemes || [],
    encryptedTopMoods: encTopMoods,
    encrypted: true,
    encryptionVersion: 1,
    stats: context.stats,
    readThisWeek: context.readThisWeek,
    recommendedBlog: data.recommendedBlog || context.recommendedBlogs[0] || null,
    retrievalMode: data.retrievalMode || "semantic-vector",
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, "weeklyDigests", `${userId}_${context.weekKey}`), firestorePayload, { merge: true });
  } catch (saveErr) {
    console.warn("Could not cache weekly digest:", saveErr.message);
  }

  return {
    userId,
    weekKey: context.weekKey,
    summary: data.summary,
    sunnahQAWrap: data.sunnahQAWrap || "",
    sunnahQAThemes: context.sunnahQAThemes || [],
    stats: context.stats,
    topMoods: context.topMoods,
    earlierTopMoods: context.earlierTopMoods,
    readThisWeek: context.readThisWeek,
    recommendedBlog: data.recommendedBlog || context.recommendedBlogs[0] || null,
    retrievalMode: data.retrievalMode || "semantic-vector",
    vaultLocked: context.vaultLocked,
    needsRefresh: false,
  };
}
