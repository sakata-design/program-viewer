import { COOKIE_NAME } from "@shared/const";
import { isDateOnlyValue } from "@shared/date";
import { TRPCError } from "@trpc/server";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import {
  publicProcedure,
  router,
  protectedProcedure,
  adminProcedure,
} from "./_core/trpc";
import { z } from "zod";
import { invokeGroqChat, generateMentorSystemPrompt } from "./_core/groq";
import {
  calculateCourseProgress,
  getAllCourseProgress,
  updateUserName,
  initializeKanbanItems,
  getKanbanItems,
  updateKanbanStatus,
  updateKanbanItemDetails,
  getAllUsers,
  getKanbanItemsByUserId,
  saveRoadmap,
  RoadmapSaveError,
  getRoadmapByTrack,
  getKanbanItemsByTrack,
  getKanbanItemsByUserIdAndTrack,
  KanbanCompletionValidationError,
  KanbanItemNotFoundError,
  toggleKanbanCompletionByCurriculumKey,
  updateKanbanStatusByCurriculumKey,
  getAdminTrackUserSummaries,
  resolveAdminTrackUserSummarySortOrder,
} from "./db";

function assertDateOnlyField(
  value: string | null | undefined,
  fieldName: string
): void {
  if (value == null) return;
  if (isDateOnlyValue(value)) return;
  throw new TRPCError({
    code: "BAD_REQUEST",
    message: `${fieldName} must be YYYY-MM-DD format`,
  });
}

export const appRouter = router({
  // if you need to use socket.io, read and register route in server/_core/index.ts, all api should start with '/api/' so that the gateway can route correctly
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return {
        success: true,
      } as const;
    }),
    updateName: protectedProcedure
      .input(z.object({ name: z.string().min(1).max(100) }))
      .mutation(async ({ ctx, input }) => {
        if (!ctx.user) {
          throw new Error("User not authenticated");
        }

        await updateUserName(ctx.user.id, input.name);

        return { success: true };
      }),
  }),

  // AIメンター
  aiMentor: router({
    chat: protectedProcedure
      .input(
        z.object({
          message: z.string().min(1),
          courseName: z.string(),
          currentTopic: z.string(),
          conversationHistory: z
            .array(
              z.object({
                role: z.enum(["user", "assistant"]),
                content: z.string(),
              })
            )
            .optional(),
        })
      )
      .mutation(async ({ ctx, input }) => {
        if (!ctx.user) {
          throw new Error("User not authenticated");
        }

        try {
          const systemPrompt = generateMentorSystemPrompt(
            input.courseName,
            input.currentTopic
          );

          const messages = [
            {
              role: "system" as const,
              content: systemPrompt,
            },
            ...(input.conversationHistory || []),
            {
              role: "user" as const,
              content: input.message,
            },
          ];

          const response = await invokeGroqChat({
            messages,
            model: "llama-3.1-8b-instant",
            temperature: 0.7,
            max_tokens: 1024,
          });

          return {
            success: true,
            response,
          };
        } catch (error) {
          console.error("AI Mentor error:", error);
          throw new Error(
            error instanceof Error ? error.message : "Failed to get AI response"
          );
        }
      }),
  }),

  // 進捗管理API
  progress: router({
    // コース進捗を集計
    getCourseSummary: protectedProcedure
      .input(z.object({ courseId: z.string() }))
      .query(async ({ ctx, input }) => {
        if (!ctx.user) {
          throw new Error("User not authenticated");
        }

        return await calculateCourseProgress(ctx.user.id, input.courseId);
      }),

    getAllProgress: protectedProcedure.query(async ({ ctx }) => {
      if (!ctx.user) {
        throw new Error("User not authenticated");
      }

      return await getAllCourseProgress(ctx.user.id);
    }),
  }),

  // ロードマップ
  roadmap: router({
    // ロードマップを保存してダッシュボードに反映
    save: protectedProcedure
      .input(
        z.object({
          trackId: z.string(),
          startDate: z.string(),
          dailyMinutes: z.number(),
          replaceExisting: z.boolean().optional(),
          items: z.array(
            z.object({
              courseId: z.string(),
              chapterId: z.string(),
              itemId: z.string(),
              itemTitle: z.string(),
              minutes: z.number(),
              startDateCsv: z.string(),
              endDateCsv: z.string(),
              hasAssignment: z.boolean().optional(),
              prRequired: z.boolean().optional(),
            })
          ),
        })
      )
      .mutation(async ({ ctx, input }) => {
        if (!ctx.user) throw new Error("User not authenticated");
        assertDateOnlyField(input.startDate, "startDate");
        input.items.forEach((item, index) => {
          assertDateOnlyField(
            item.startDateCsv,
            `items[${index}].startDateCsv`
          );
          assertDateOnlyField(item.endDateCsv, `items[${index}].endDateCsv`);
        });
        try {
          const result = await saveRoadmap(
            ctx.user.id,
            input.trackId,
            input.startDate,
            input.dailyMinutes,
            input.items,
            input.replaceExisting ?? false
          );
          return { success: true, roadmapId: result.roadmapId };
        } catch (error) {
          const classified =
            error instanceof RoadmapSaveError
              ? error
              : new RoadmapSaveError(
                  "ROADMAP_SAVE_UNKNOWN_DB_ERROR",
                  "Unknown database error while saving roadmap",
                  error,
                  "unknown"
                );

          if (classified.code !== "ROADMAP_SAVE_REPLACE_CONFIRM_REQUIRED") {
            console.error("[roadmap.save] Failed:", {
              errorId: classified.errorId,
              code: classified.code,
              userId: ctx.user.id,
              trackId: input.trackId,
              itemCount: input.items.length,
              error,
            });
          }

          throw new TRPCError({
            code:
              classified.code === "ROADMAP_SAVE_REPLACE_CONFIRM_REQUIRED"
                ? "BAD_REQUEST"
                : "INTERNAL_SERVER_ERROR",
            message: `${classified.code}|${classified.errorId}|${classified.phase}|${classified.detail ?? ""}`,
            cause: error,
          });
        }
      }),

    // トラックのロードマップ存在チェック
    getByTrack: protectedProcedure
      .input(z.object({ trackId: z.string() }))
      .query(async ({ ctx, input }) => {
        if (!ctx.user) throw new Error("User not authenticated");
        const roadmap = await getRoadmapByTrack(ctx.user.id, input.trackId);
        return roadmap;
      }),
  }),

  // 看板ダッシュボード
  dashboard: router({
    // 看板アイテムを初期化（プログラムから一括登録）
    initializeItems: protectedProcedure
      .input(
        z.object({
          courseId: z.string(),
          items: z.array(
            z.object({
              chapterId: z.string(),
              itemId: z.string(),
              itemTitle: z.string(),
              sortOrder: z.number(),
              hasAssignment: z.boolean().optional(),
              prRequired: z.boolean().optional(),
            })
          ),
        })
      )
      .mutation(async ({ ctx, input }) => {
        if (!ctx.user) throw new Error("User not authenticated");
        await initializeKanbanItems(ctx.user.id, input.courseId, input.items);
        return { success: true };
      }),

    // 看板アイテムを取得
    getItems: protectedProcedure
      .input(z.object({ courseId: z.string() }))
      .query(async ({ ctx, input }) => {
        if (!ctx.user) throw new Error("User not authenticated");
        return await getKanbanItems(ctx.user.id, input.courseId);
      }),

    // ステータスを更新（ドラッグ&ドロップ）
    updateStatus: protectedProcedure
      .input(
        z.object({
          itemIds: z.array(z.number()),
          status: z.enum(["not_started", "in_progress", "completed"]),
          sortOrders: z.array(
            z.object({ id: z.number(), sortOrder: z.number() })
          ),
          completedAt: z.string().nullable().optional(),
        })
      )
      .mutation(async ({ ctx, input }) => {
        if (!ctx.user) throw new Error("User not authenticated");
        assertDateOnlyField(input.completedAt, "completedAt");
        try {
          await updateKanbanStatus(
            ctx.user.id,
            input.itemIds,
            input.status,
            input.sortOrders,
            input.completedAt
          );
          return { success: true as const };
        } catch (error) {
          if (error instanceof KanbanCompletionValidationError) {
            return {
              success: false as const,
              validationError: {
                itemId: error.itemId,
                missingFields: error.missingFields,
                invalidFields: error.invalidFields,
              },
            };
          }
          throw error;
        }
      }),

    // アイテム詳細を更新（期日・完了日・PR URL）
    updateItem: protectedProcedure
      .input(
        z.object({
          id: z.number(),
          dueDate: z.string().nullable().optional(),
          completedAt: z.string().nullable().optional(),
          prUrl: z.string().nullable().optional(),
        })
      )
      .mutation(async ({ ctx, input }) => {
        if (!ctx.user) throw new Error("User not authenticated");
        assertDateOnlyField(input.dueDate, "dueDate");
        assertDateOnlyField(input.completedAt, "completedAt");
        const normalizedPrUrl =
          input.prUrl === undefined ? undefined : input.prUrl?.trim() || null;
        try {
          await updateKanbanItemDetails(ctx.user.id, input.id, {
            dueDate: input.dueDate,
            completedAt: input.completedAt ?? undefined,
            prUrl: normalizedPrUrl,
          });
          return { success: true as const };
        } catch (error) {
          if (error instanceof KanbanCompletionValidationError) {
            return {
              success: false as const,
              validationError: {
                itemId: error.itemId,
                missingFields: error.missingFields,
                invalidFields: error.invalidFields,
              },
            };
          }
          if (error instanceof KanbanItemNotFoundError) {
            throw new TRPCError({
              code: "NOT_FOUND",
              message: "Kanban item not found",
            });
          }
          throw error;
        }
      }),

    toggleCompletionByCurriculumKey: protectedProcedure
      .input(
        z.object({
          trackId: z.string(),
          courseId: z.string(),
          itemId: z.string(),
          completed: z.boolean(),
          completedAt: z.string().nullable().optional(),
          prUrl: z.string().nullable().optional(),
        })
      )
      .mutation(async ({ ctx, input }) => {
        if (!ctx.user) throw new Error("User not authenticated");
        assertDateOnlyField(input.completedAt, "completedAt");
        try {
          const item = await toggleKanbanCompletionByCurriculumKey(
            ctx.user.id,
            {
              trackId: input.trackId,
              courseId: input.courseId,
              itemId: input.itemId,
              completed: input.completed,
              completedAt: input.completedAt ?? undefined,
              prUrl: input.prUrl ?? undefined,
            }
          );

          return { success: true as const, item };
        } catch (error) {
          if (error instanceof KanbanCompletionValidationError) {
            return {
              success: false as const,
              validationError: {
                itemId: error.itemId,
                missingFields: error.missingFields,
                invalidFields: error.invalidFields,
              },
            };
          }
          if (error instanceof KanbanItemNotFoundError) {
            throw new TRPCError({
              code: "NOT_FOUND",
              message: "Kanban item not found for this track/course/item",
            });
          }
          throw error;
        }
      }),

    // プログラムキーでステータスを直接更新（3段階対応）
    updateStatusByCurriculumKey: protectedProcedure
      .input(
        z.object({
          trackId: z.string(),
          courseId: z.string(),
          itemId: z.string(),
          status: z.enum(["not_started", "in_progress", "completed"]),
          completedAt: z.string().nullable().optional(),
          prUrl: z.string().nullable().optional(),
        })
      )
      .mutation(async ({ ctx, input }) => {
        if (!ctx.user) throw new Error("User not authenticated");
        assertDateOnlyField(input.completedAt, "completedAt");
        try {
          const item = await updateKanbanStatusByCurriculumKey(ctx.user.id, {
            trackId: input.trackId,
            courseId: input.courseId,
            itemId: input.itemId,
            status: input.status,
            completedAt: input.completedAt ?? undefined,
            prUrl: input.prUrl ?? undefined,
          });

          return { success: true as const, item };
        } catch (error) {
          if (error instanceof KanbanCompletionValidationError) {
            return {
              success: false as const,
              validationError: {
                itemId: error.itemId,
                missingFields: error.missingFields,
                invalidFields: error.invalidFields,
              },
            };
          }
          if (error instanceof KanbanItemNotFoundError) {
            throw new TRPCError({
              code: "NOT_FOUND",
              message: "Kanban item not found for this track/course/item",
            });
          }
          throw error;
        }
      }),

    // トラック単位で看板アイテムを取得
    getItemsByTrack: protectedProcedure
      .input(z.object({ trackId: z.string() }))
      .query(async ({ ctx, input }) => {
        if (!ctx.user) throw new Error("User not authenticated");
        return await getKanbanItemsByTrack(ctx.user.id, input.trackId);
      }),

    // Admin用: 全ユーザー一覧
    adminGetUsers: adminProcedure.query(async () => {
      return await getAllUsers();
    }),

    // Admin用: 指定トラックの全ユーザー進捗サマリー
    adminGetTrackUserSummaries: adminProcedure
      .input(
        z.object({
          trackId: z.string(),
          includeAdmins: z.boolean().optional(),
          sortBy: z
            .enum(["health", "completionRate", "onTimeRate", "name"])
            .optional(),
          sortOrder: z.enum(["asc", "desc"]).optional(),
        })
      )
      .query(async ({ input }) => {
        const sortBy = input.sortBy ?? "health";
        const sortOrder = resolveAdminTrackUserSummarySortOrder(
          sortBy,
          input.sortOrder
        );

        return await getAdminTrackUserSummaries(input.trackId, {
          includeAdmins: input.includeAdmins ?? false,
          sortBy,
          sortOrder,
        });
      }),

    // Admin用: 指定ユーザーの看板アイテム
    adminGetUserItems: adminProcedure
      .input(
        z.object({
          userId: z.number(),
          courseId: z.string(),
        })
      )
      .query(async ({ input }) => {
        return await getKanbanItemsByUserId(input.userId, input.courseId);
      }),

    // Admin用: 指定ユーザーのトラック単位の看板アイテム
    adminGetUserItemsByTrack: adminProcedure
      .input(
        z.object({
          userId: z.number(),
          trackId: z.string(),
        })
      )
      .query(async ({ input }) => {
        return await getKanbanItemsByUserIdAndTrack(
          input.userId,
          input.trackId
        );
      }),
  }),
});

export type AppRouter = typeof appRouter;
