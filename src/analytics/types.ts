export type DateRangeKey = "7d" | "30d" | "3m" | "1y" | "custom";
export interface CustomDateRange {
  start: string;
  end: string;
}
export type ContentStatus = "approved" | "pending" | "rejected";
export type UserRole = "visitor" | "contributor" | "subadmin" | "admin";
export type InteractionType = "view" | "comment" | "like" | "download";

export interface AnalyticsUser {
  email: string;
  name: string;
  role: UserRole;
  registeredAt: number;
  lastActiveAt: number | null;
}

export interface AnalyticsPost {
  id: string;
  title: string;
  author: string;
  authorEmail: string;
  category: string;
  status: ContentStatus;
  createdAt: number;
}

export interface AnalyticsNote {
  id: string;
  name: string;
  course: string;
  semester: string;
  fileType: string;
  uploader: string;
  uploaderEmail: string;
  status: ContentStatus;
  uploadedAt: number;
}

export interface InteractionEvent {
  type: InteractionType;
  targetId: string;
  userEmail: string;
  timestamp: number;
}

export interface AnalyticsDataset {
  users: AnalyticsUser[];
  posts: AnalyticsPost[];
  notes: AnalyticsNote[];
  events: InteractionEvent[];
}

export interface TimeBucket {
  label: string;
  start: number;
  end: number;
}

export interface TimeWindow {
  start: number;
  end: number;
}

export interface NamedValue {
  name: string;
  value: number;
}

export type TrendPoint = { label: string } & Record<string, number | string>;

export interface StatCardData {
  key: string;
  label: string;
  value: number;
  previous: number | null;
  hint?: string;
}

export interface TopPostRow {
  id: string;
  title: string;
  category: string;
  author: string;
  views: number;
  comments: number;
  likes: number;
}

export interface TopNoteRow {
  id: string;
  name: string;
  course: string;
  semester: string;
  fileType: string;
  downloads: number;
}

export type ActivityKind = "registration" | "post" | "note" | "comment" | "like" | "download";

export interface ActivityItem {
  id: string;
  kind: ActivityKind;
  actor: string;
  description: string;
  timestamp: number;
}

export interface AnalyticsReport {
  window: TimeWindow;
  overview: StatCardData[];
  users: {
    total: number;
    newUsers: number;
    active: number;
    inactive: number;
    registrationsTrend: TrendPoint[];
    roleDistribution: NamedValue[];
    activity: NamedValue[];
  };
  blogs: {
    publishingTrend: TrendPoint[];
    categories: { name: string; posts: number; views: number }[];
    topViewed: TopPostRow[];
    mostCommented: TopPostRow[];
  };
  engagement: {
    trend: TrendPoint[];
    breakdown: NamedValue[];
    avgViewsPerPost: number;
    avgCommentsPerPost: number;
    engagementRate: number;
    interactionsPerActiveUser: number;
  };
  notes: {
    uploads: number;
    downloads: number;
    trend: TrendPoint[];
    subjects: { name: string; downloads: number; uploads: number }[];
    fileTypes: NamedValue[];
    topDownloaded: TopNoteRow[];
  };
  recentActivity: ActivityItem[];
}
