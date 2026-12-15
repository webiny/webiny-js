import { DomainError } from "@webiny/feature/admin";
import type { StoreWorkflowUseCase } from "~/admin/editor/useCases/storeWorkflow/abstractions.js";
import { WorkflowErrorCode } from "~/shared/workflow/errors.js";
import type { EditorStep } from "~/admin/editor/domain/types.js";
import { StepAssignment } from "~/admin/editor/model/assignment/StepAssignment.js";
import { ReviewConfig } from "~/admin/editor/model/ReviewConfig.js";
import type { StepFieldError } from "~/admin/editor/model/StepFieldError.js";
import type { WorkflowBlockingReview } from "~/shared/workflow/WorkflowBlockingReview.js";
import type { StepWarningLine } from "~/admin/editor/model/StepWarningLine.js";
import type { ShownCardError } from "./ShownCardError.js";
import type { SaveBannerState } from "./SaveBannerState.js";
import type { WorkflowAppKind } from "~/admin/domain/WorkflowAppKind.js";

export interface ValidationFailure {
    kind: "validation";
    message: string;
    stepId: string | null;
    field: string | null;
    workflowId: string | null;
    ruleId: string | null;
}

export interface ConflictFailure {
    kind: "conflict";
    savedByName: string;
}

export interface NotFoundFailure {
    kind: "notFound";
}

export interface ServerFailure {
    kind: "server";
    message: string;
}

export interface TransportFailure {
    kind: "transport";
}

export type SaveFailure =
    | ValidationFailure
    | ConflictFailure
    | NotFoundFailure
    | ServerFailure
    | TransportFailure;

export interface BlockedDeleteData {
    count: number;
    reviews: WorkflowBlockingReview[];
}

export interface DuplicateBannerParams {
    appKind: WorkflowAppKind;
    modelName: string;
    workflowName: string;
}

export class WorkflowSaveFailure {
    private static readonly FALLBACK_SAVED_BY = "Someone";

    private static readonly RULES_FIELD = "config.assignment.rules";

    private static readonly INDEXED_RULE_FIELD = /^config\.assignment\.rules\.(\d+)(?:\.(.+))?$/;

    private static readonly SAVE_FAILURE_PREFIX = "Could not save the workflow — ";

    public static map(error: StoreWorkflowUseCase.Error): SaveFailure {
        if (error.is(DomainError.DEFAULT_CODE)) {
            return { kind: "transport" };
        }
        if (error.is(WorkflowErrorCode.Validation)) {
            return WorkflowSaveFailure.mapValidation(error);
        }
        if (error.is(WorkflowErrorCode.Conflict)) {
            return WorkflowSaveFailure.mapConflict(error);
        }
        if (error.is(WorkflowErrorCode.NotFound)) {
            return { kind: "notFound" };
        }
        return { kind: "server", message: error.message };
    }

    public static ruleErrors(
        failure: ValidationFailure,
        step: EditorStep | null
    ): StepFieldError[] {
        const field = failure.field ?? "";
        const match = WorkflowSaveFailure.INDEXED_RULE_FIELD.exec(field);
        if (match === null) {
            return [{ field, message: failure.message, ruleId: failure.ruleId }];
        }

        const index = Number(match[1]);
        const path = match[2];
        let normalised: string = WorkflowSaveFailure.RULES_FIELD;
        if (path !== undefined) {
            normalised = `${WorkflowSaveFailure.RULES_FIELD}.${path}`;
        }
        let ruleId = failure.ruleId;
        if (ruleId === null && step !== null) {
            const config = ReviewConfig.read(step.config);
            const assignment = StepAssignment.read(config.assignment);
            const unreadRules = assignment.unreadRules ?? [];
            const pointsAtUnread = unreadRules.some(unread => unread.index === index);
            const unreadBefore = unreadRules.filter(unread => unread.index < index).length;
            const rule = pointsAtUnread ? undefined : assignment.rules[index - unreadBefore];
            ruleId = rule === undefined ? null : rule.id;
        }
        return [{ field: normalised, message: failure.message, ruleId }];
    }

    public static blockedDelete(data: unknown): BlockedDeleteData {
        if (!WorkflowSaveFailure.isRecord(data)) {
            return { count: 0, reviews: [] };
        }
        const entries = Array.isArray(data.reviews) ? data.reviews : [];
        const reviews: WorkflowBlockingReview[] = [];
        for (const entry of entries) {
            const review = WorkflowSaveFailure.readReview(entry);
            if (review !== null) {
                reviews.push(review);
            }
        }
        const count = typeof data.count === "number" ? data.count : reviews.length;

        return { count, reviews };
    }

    public static omitShown(
        lines: StepWarningLine[],
        shown: ShownCardError | null
    ): StepWarningLine[] {
        if (shown === null) {
            return lines;
        }
        return lines.filter(line => {
            if (line.text === shown.text) {
                return false;
            }
            if (shown.rulePrefix !== null && line.severity === "error") {
                return !line.text.startsWith(shown.rulePrefix);
            }
            return true;
        });
    }

    public static toBanner(message: string): SaveBannerState {
        return { kind: "message", message: `${WorkflowSaveFailure.SAVE_FAILURE_PREFIX}${message}` };
    }

    public static duplicateMessage(params: DuplicateBannerParams): string {
        const prefix = WorkflowSaveFailure.SAVE_FAILURE_PREFIX;
        if (params.appKind === "wb") {
            return `${prefix}${params.modelName} already have a workflow: “${params.workflowName}”. ${params.modelName} can have one workflow.`;
        }
        return `${prefix}${params.modelName} already has a workflow: “${params.workflowName}”. A model can have one workflow.`;
    }

    private static readString(source: Record<string, unknown>, key: string): string | null {
        const value = source[key];
        return typeof value === "string" && value !== "" ? value : null;
    }

    private static mapValidation(error: StoreWorkflowUseCase.Error): ValidationFailure {
        let data: Record<string, unknown> = {};
        if (WorkflowSaveFailure.isRecord(error.data)) {
            data = error.data;
        }

        return {
            kind: "validation",
            message: error.message,
            stepId: WorkflowSaveFailure.readString(data, "stepId"),
            field: WorkflowSaveFailure.readString(data, "field"),
            workflowId: WorkflowSaveFailure.readString(data, "workflowId"),
            ruleId: WorkflowSaveFailure.readString(data, "ruleId")
        };
    }

    private static mapConflict(error: StoreWorkflowUseCase.Error): ConflictFailure {
        let data: Record<string, unknown> = {};
        if (WorkflowSaveFailure.isRecord(error.data)) {
            data = error.data;
        }
        const savedBy = WorkflowSaveFailure.isRecord(data.savedBy) ? data.savedBy : {};
        const name = WorkflowSaveFailure.readString(savedBy, "displayName");

        return { kind: "conflict", savedByName: name ?? WorkflowSaveFailure.FALLBACK_SAVED_BY };
    }

    private static readReview(value: unknown): WorkflowBlockingReview | null {
        if (!WorkflowSaveFailure.isRecord(value)) {
            return null;
        }
        const {
            reviewId,
            model,
            targetId,
            targetRevisionId,
            title,
            stepPosition,
            stepCount,
            stepName
        } = value;
        if (
            typeof reviewId !== "string" ||
            typeof model !== "string" ||
            typeof targetId !== "string" ||
            typeof targetRevisionId !== "string" ||
            typeof title !== "string" ||
            typeof stepPosition !== "number" ||
            typeof stepCount !== "number" ||
            typeof stepName !== "string"
        ) {
            return null;
        }
        return {
            reviewId,
            model,
            targetId,
            targetRevisionId,
            title,
            stepPosition,
            stepCount,
            stepName
        };
    }

    private static isRecord(value: unknown): value is Record<string, unknown> {
        return typeof value === "object" && value !== null && !Array.isArray(value);
    }
}
