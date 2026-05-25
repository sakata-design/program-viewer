import type { InferSelectModel } from "drizzle-orm";
import type { kanbanItems } from "../../drizzle/schema";
import {
  KanbanCompletionValidationError,
  type CompletionValidationField,
} from "./errors";
export { isValidHttpUrl } from "@shared/url";
import { isValidHttpUrl } from "@shared/url";

type KanbanItem = InferSelectModel<typeof kanbanItems>;

export function normalizePrUrl(
  value?: string | null
): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function resolveRequiresPr(item: KanbanItem): boolean {
  return Boolean(item.prRequired) || Boolean(item.hasAssignment);
}

export function validateCompletionRequirements(
  item: KanbanItem,
  overrides?: {
    completedAt?: Date | string | null;
    prUrl?: string | null;
  }
): void {
  const missingFields: CompletionValidationField[] = [];
  const invalidFields: CompletionValidationField[] = [];

  const completedAtCandidate =
    overrides?.completedAt !== undefined
      ? overrides.completedAt
      : item.completedAt;
  if (!completedAtCandidate) {
    missingFields.push("completedAt");
  }

  if (resolveRequiresPr(item)) {
    const prUrlCandidateRaw =
      overrides?.prUrl !== undefined ? overrides.prUrl : item.prUrl;
    const prUrlCandidate =
      typeof prUrlCandidateRaw === "string" ? prUrlCandidateRaw.trim() : "";
    if (!prUrlCandidate) {
      missingFields.push("prUrl");
    } else if (!isValidHttpUrl(prUrlCandidate)) {
      invalidFields.push("prUrl");
    }
  }

  if (missingFields.length > 0 || invalidFields.length > 0) {
    throw new KanbanCompletionValidationError(
      item.id,
      missingFields,
      invalidFields
    );
  }
}
