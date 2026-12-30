import { ROLE_LABELS } from "../utils/authStorage.js";
import {
  buildBuckets,
  findBucketIndex,
  inWindow,
  previousWindow,
  windowFromBuckets,
} from "./timeRanges.ts";
import type {
  ActivityItem,
  AnalyticsDataset,
  AnalyticsPost,
  AnalyticsReport,
  CustomDateRange,
  DateRangeKey,
  InteractionEvent,
  InteractionType,
  NamedValue,
  StatCardData,
  TimeBucket,
  TimeWindow,
  TopNoteRow,
  TopPostRow,
  TrendPoint,
} from "./types.ts";

const ROLE_NAMES = ROLE_LABELS as Record<string, string>;

function countBy<T>(items: T[], getKey: (item: T) => string): Map<string, number> {
  const counts = new Map<string, number>();
  items.forEach((item) => {
    const key = getKey(item);
    counts.set(key, (counts.get(key) || 0) + 1);
  });
  return counts;
}

function toNamedValues(counts: Map<string, number>): NamedValue[] {
  return Array.from(counts, ([name, value]) => ({ name, value })).sort(
    (a, b) => b.value - a.value || a.name.localeCompare(b.name)
  );
}

function createTrend(
  buckets: TimeBucket[],
  series: Record<string, number[]>
): TrendPoint[] {
  const keys = Object.keys(series);
  return buckets.map((bucket, index) => {
    const point: TrendPoint = { label: bucket.label };
    keys.forEach((key) => {
      point[key] = series[key][index];
    });
    return point;
  });
}

function bucketCounts<T>(
  items: T[],
  getTime: (item: T) => number,
  buckets: TimeBucket[]
): number[] {
  const counts = buckets.map(() => 0);
  items.forEach((item) => {
    const index = findBucketIndex(getTime(item), buckets);
    if (index >= 0) counts[index] += 1;
  });
  return counts;
}

function round(value: number, digits = 1): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

export function buildAnalyticsReport(
  data: AnalyticsDataset,
  range: DateRangeKey,
  now: number,
  customRange?: CustomDateRange
): AnalyticsReport {
  const buckets = buildBuckets(range, now, customRange);
  const current = windowFromBuckets(buckets);
  const previous = previousWindow(current);

  const eventsInWindow = (window: TimeWindow) =>
    data.events.filter((event) => inWindow(event.timestamp, window));
  const currentEvents = eventsInWindow(current);
  const eventsOfType = (type: InteractionType, events: InteractionEvent[] = currentEvents) =>
    events.filter((event) => event.type === type);
  const countEvents = (type: InteractionType, window: TimeWindow) =>
    data.events.reduce(
      (total, event) => total + (event.type === type && inWindow(event.timestamp, window) ? 1 : 0),
      0
    );
  const postsIn = (window: TimeWindow) =>
    data.posts.filter((post) => inWindow(post.createdAt, window));
  const notesIn = (window: TimeWindow) =>
    data.notes.filter((note) => inWindow(note.uploadedAt, window));

  const views = eventsOfType("view");
  const comments = eventsOfType("comment");
  const likes = eventsOfType("like");
  const downloads = eventsOfType("download");
  const currentPosts = postsIn(current);
  const currentNotes = notesIn(current);

  const newUsers = data.users.filter((user) => inWindow(user.registeredAt, current)).length;
  const stat = (
    key: string,
    label: string,
    compute: (window: TimeWindow) => number
  ): StatCardData => ({ key, label, value: compute(current), previous: compute(previous) });

  const overview: StatCardData[] = [
    {
      key: "users",
      label: "Total Users",
      value: data.users.length,
      previous: null,
      hint: `+${newUsers} new in period`,
    },
    stat("pending", "Pending Posts", (window) =>
      postsIn(window).filter((post) => post.status === "pending").length
    ),
    stat("rejected", "Rejected Posts", (window) =>
      postsIn(window).filter((post) => post.status === "rejected").length
    ),
    stat("pendingNotes", "Pending Notes", (window) =>
      notesIn(window).filter((note) => note.status === "pending").length
    ),
    stat("notes", "Uploaded Notes", (window) => notesIn(window).length),
    stat("downloads", "Note Downloads", (window) => countEvents("download", window)),
  ];

  const activeEmails = new Set(currentEvents.map((event) => event.userEmail).filter(Boolean));
  data.users.forEach((user) => {
    if (user.lastActiveAt !== null && inWindow(user.lastActiveAt, current)) {
      activeEmails.add(user.email);
    }
  });
  const activeUsers = data.users.filter((user) => activeEmails.has(user.email)).length;

  const postById = new Map(data.posts.map((post) => [post.id, post]));
  const noteById = new Map(data.notes.map((note) => [note.id, note]));
  const viewsByPost = countBy(views, (event) => event.targetId);
  const commentsByPost = countBy(comments, (event) => event.targetId);
  const likesByPost = countBy(likes, (event) => event.targetId);
  const downloadsByNote = countBy(downloads, (event) => event.targetId);

  const toPostRow = (post: AnalyticsPost): TopPostRow => ({
    id: post.id,
    title: post.title,
    category: post.category,
    author: post.author,
    views: viewsByPost.get(post.id) || 0,
    comments: commentsByPost.get(post.id) || 0,
    likes: likesByPost.get(post.id) || 0,
  });
  const postRows = data.posts.filter((post) => post.status === "approved").map(toPostRow);
  const topBy = (key: "views" | "comments") =>
    postRows
      .filter((row) => row[key] > 0)
      .sort((a, b) => b[key] - a[key] || a.title.localeCompare(b.title))
      .slice(0, 5);

  const categoryStats = new Map<string, { posts: number; views: number }>();
  const categoryEntry = (name: string) => {
    if (!categoryStats.has(name)) categoryStats.set(name, { posts: 0, views: 0 });
    return categoryStats.get(name)!;
  };
  currentPosts.forEach((post) => {
    categoryEntry(post.category).posts += 1;
  });
  views.forEach((event) => {
    const post = postById.get(event.targetId);
    if (post) categoryEntry(post.category).views += 1;
  });

  const subjectStats = new Map<string, { downloads: number; uploads: number }>();
  const subjectEntry = (name: string) => {
    if (!subjectStats.has(name)) subjectStats.set(name, { downloads: 0, uploads: 0 });
    return subjectStats.get(name)!;
  };
  currentNotes.forEach((note) => {
    subjectEntry(note.course).uploads += 1;
  });
  downloads.forEach((event) => {
    const note = noteById.get(event.targetId);
    if (note) subjectEntry(note.course).downloads += 1;
  });

  const topDownloaded: TopNoteRow[] = data.notes
    .map((note) => ({
      id: note.id,
      name: note.name,
      course: note.course,
      semester: note.semester,
      fileType: note.fileType,
      downloads: downloadsByNote.get(note.id) || 0,
    }))
    .filter((row) => row.downloads > 0)
    .sort((a, b) => b.downloads - a.downloads || a.name.localeCompare(b.name))
    .slice(0, 5);

  const viewedPosts = Math.max(1, viewsByPost.size);
  const interactionCount = views.length + comments.length + likes.length + downloads.length;

  return {
    window: current,
    overview,
    users: {
      total: data.users.length,
      newUsers,
      active: activeUsers,
      inactive: data.users.length - activeUsers,
      registrationsTrend: createTrend(buckets, {
        registrations: bucketCounts(data.users, (user) => user.registeredAt, buckets),
      }),
      roleDistribution: toNamedValues(
        countBy(data.users, (user) => ROLE_NAMES[user.role] || user.role)
      ),
      activity: [
        { name: "Active", value: activeUsers },
        { name: "Inactive", value: data.users.length - activeUsers },
      ],
    },
    blogs: {
      publishingTrend: createTrend(buckets, {
        submitted: bucketCounts(currentPosts, (post) => post.createdAt, buckets),
        published: bucketCounts(
          currentPosts.filter((post) => post.status === "approved"),
          (post) => post.createdAt,
          buckets
        ),
      }),
      categories: Array.from(categoryStats, ([name, stats]) => ({ name, ...stats })).sort(
        (a, b) => b.views - a.views || b.posts - a.posts
      ),
      topViewed: topBy("views"),
      mostCommented: topBy("comments"),
    },
    engagement: {
      trend: createTrend(buckets, {
        views: bucketCounts(views, (event) => event.timestamp, buckets),
        likes: bucketCounts(likes, (event) => event.timestamp, buckets),
        comments: bucketCounts(comments, (event) => event.timestamp, buckets),
      }),
      breakdown: [
        { name: "Views", value: views.length },
        { name: "Likes", value: likes.length },
        { name: "Comments", value: comments.length },
        { name: "Downloads", value: downloads.length },
      ],
      avgViewsPerPost: round(views.length / viewedPosts),
      avgCommentsPerPost: round(comments.length / viewedPosts),
      engagementRate: views.length
        ? round(((comments.length + likes.length) / views.length) * 100)
        : 0,
      interactionsPerActiveUser: activeUsers ? round(interactionCount / activeUsers) : 0,
    },
    notes: {
      uploads: currentNotes.length,
      downloads: downloads.length,
      trend: createTrend(buckets, {
        uploads: bucketCounts(currentNotes, (note) => note.uploadedAt, buckets),
        downloads: bucketCounts(downloads, (event) => event.timestamp, buckets),
      }),
      subjects: Array.from(subjectStats, ([name, stats]) => ({ name, ...stats }))
        .sort((a, b) => b.downloads - a.downloads || b.uploads - a.uploads)
        .slice(0, 8),
      fileTypes: toNamedValues(countBy(currentNotes, (note) => note.fileType)),
      topDownloaded,
    },
    recentActivity: buildRecentActivity(data, current, postById, noteById),
  };
}

function buildRecentActivity(
  data: AnalyticsDataset,
  window: TimeWindow,
  postById: Map<string, AnalyticsPost>,
  noteById: Map<string, AnalyticsDataset["notes"][number]>
): ActivityItem[] {
  const names = new Map(data.users.map((user) => [user.email, user.name]));
  const nameOf = (email: string) => names.get(email) || "A user";
  const items: ActivityItem[] = [];

  data.users.forEach((user) => {
    if (!inWindow(user.registeredAt, window)) return;
    items.push({
      id: `user-${user.email}`,
      kind: "registration",
      actor: user.name,
      description: `joined as ${ROLE_NAMES[user.role] || user.role}`,
      timestamp: user.registeredAt,
    });
  });

  data.posts.forEach((post) => {
    if (!inWindow(post.createdAt, window)) return;
    const action =
      post.status === "approved"
        ? "published"
        : post.status === "pending"
          ? "submitted for review"
          : "submitted (rejected)";
    items.push({
      id: `post-${post.id}`,
      kind: "post",
      actor: post.author,
      description: `${action} “${post.title}”`,
      timestamp: post.createdAt,
    });
  });

  data.notes.forEach((note) => {
    if (!inWindow(note.uploadedAt, window)) return;
    items.push({
      id: `note-${note.id}`,
      kind: "note",
      actor: note.uploader,
      description: `uploaded “${note.name}” (${note.fileType})`,
      timestamp: note.uploadedAt,
    });
  });

  data.events.forEach((event, index) => {
    if (event.type === "view" || !inWindow(event.timestamp, window)) return;
    const target =
      event.type === "download"
        ? noteById.get(event.targetId)?.name
        : postById.get(event.targetId)?.title;
    if (!target) return;
    const verb =
      event.type === "download" ? "downloaded" : event.type === "like" ? "liked" : "commented on";
    items.push({
      id: `event-${index}`,
      kind: event.type,
      actor: nameOf(event.userEmail),
      description: `${verb} “${target}”`,
      timestamp: event.timestamp,
    });
  });

  return items.sort((a, b) => b.timestamp - a.timestamp).slice(0, 12);
}
