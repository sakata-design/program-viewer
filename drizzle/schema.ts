import {
  mysqlTable,
  int,
  varchar,
  timestamp,
  text,
  mysqlEnum,
  uniqueIndex,
} from "drizzle-orm/mysql-core";

export const kanbanItems = mysqlTable("kanbanItems", {
  id: int().autoincrement().notNull(),
  userId: int().notNull(),
  courseId: varchar({ length: 128 }).notNull(),
  chapterId: varchar({ length: 128 }).notNull(),
  itemId: varchar({ length: 128 }).notNull(),
  itemTitle: text(),
  trackId: varchar({ length: 128 }),
  hasAssignment: int().default(0).notNull(),
  prRequired: int().default(0).notNull(),
  status: mysqlEnum("status", ["not_started", "in_progress", "completed"])
    .default("not_started")
    .notNull(),
  sortOrder: int().default(0),
  dueDate: varchar({ length: 10 }),
  completedAt: timestamp({ mode: "string" }),
  prUrl: text(),
  createdAt: timestamp({ mode: "string" })
    .default("CURRENT_TIMESTAMP")
    .notNull(),
  updatedAt: timestamp({ mode: "string" }).defaultNow().onUpdateNow().notNull(),
});

export const roadmapItemTimes = mysqlTable(
  "roadmapItemTimes",
  {
    id: int().autoincrement().notNull(),
    roadmapId: int().notNull(),
    courseId: varchar({ length: 128 }).notNull(),
    itemId: varchar({ length: 128 }).notNull(),
    minutes: int().default(0).notNull(),
    startDateCsv: varchar({ length: 10 }),
    endDateCsv: varchar({ length: 10 }),
    createdAt: timestamp({ mode: "string" })
      .default("CURRENT_TIMESTAMP")
      .notNull(),
    updatedAt: timestamp({ mode: "string" })
      .defaultNow()
      .onUpdateNow()
      .notNull(),
  },
  table => [
    uniqueIndex("roadmapItemTimes_roadmapId_courseId_itemId_unique").on(
      table.roadmapId,
      table.courseId,
      table.itemId
    ),
  ]
);

export const roadmaps = mysqlTable(
  "roadmaps",
  {
    id: int().autoincrement().notNull(),
    userId: int().notNull(),
    trackId: varchar({ length: 128 }).notNull(),
    startDate: varchar({ length: 10 }).notNull(),
    dailyMinutes: int().notNull(),
    createdAt: timestamp({ mode: "string" })
      .default("CURRENT_TIMESTAMP")
      .notNull(),
    updatedAt: timestamp({ mode: "string" })
      .defaultNow()
      .onUpdateNow()
      .notNull(),
  },
  table => [
    uniqueIndex("roadmaps_userId_trackId_unique").on(
      table.userId,
      table.trackId
    ),
  ]
);

export const users = mysqlTable(
  "users",
  {
    id: int().autoincrement().notNull(),
    openId: varchar({ length: 64 }).notNull(),
    name: text(),
    email: varchar({ length: 320 }),
    loginMethod: varchar({ length: 64 }),
    role: mysqlEnum(["user", "admin"]).default("user").notNull(),
    createdAt: timestamp({ mode: "string" })
      .default("CURRENT_TIMESTAMP")
      .notNull(),
    updatedAt: timestamp({ mode: "string" })
      .defaultNow()
      .onUpdateNow()
      .notNull(),
    lastSignedIn: timestamp({ mode: "string" })
      .default("CURRENT_TIMESTAMP")
      .notNull(),
  },
  table => [uniqueIndex("users_openId_unique").on(table.openId)]
);
