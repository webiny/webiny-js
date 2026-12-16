import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { ReviewTargetEditorError } from "~/api/domain/review/errors.js";

export interface ReviewTargetEditorField {
    path: string;
    label: string;
    type: string;
    value: unknown;
    writable: boolean;
}

export interface ReviewTargetContent {
    title: string;
    fields: ReviewTargetEditorField[];
}

export interface ReviewTargetEditorReadParams {
    model: string;
    targetId: string;
    targetRevisionId: string;
}

export interface ReviewTargetEditorUpdateParams extends ReviewTargetEditorReadParams {
    values: Record<string, unknown>;
}

export interface ReviewTargetEditorUpdateResult {
    applied: string[];
}

export interface IReviewTargetEditor {
    canEdit(model: string): boolean;
    read(
        params: ReviewTargetEditorReadParams
    ): Promise<Result<ReviewTargetContent, ReviewTargetEditorError>>;
    update(
        params: ReviewTargetEditorUpdateParams
    ): Promise<Result<ReviewTargetEditorUpdateResult, ReviewTargetEditorError>>;
}

export const ReviewTargetEditor = createAbstraction<IReviewTargetEditor>("ReviewTargetEditor");

export namespace ReviewTargetEditor {
    export type Interface = IReviewTargetEditor;
    export type Field = ReviewTargetEditorField;
    export type Content = ReviewTargetContent;
    export type ReadParams = ReviewTargetEditorReadParams;
    export type UpdateParams = ReviewTargetEditorUpdateParams;
    export type UpdateResult = ReviewTargetEditorUpdateResult;
}
