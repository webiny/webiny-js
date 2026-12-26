import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { AssignmentEntry } from "~/api/domain/assignment/types.js";
import type { AssignmentPersistenceError } from "~/api/domain/assignment/errors.js";

export interface ListReviewAssignmentsInput {
    reviewId: string;
}

export interface IListReviewAssignmentsUseCaseErrors {
    persistence: AssignmentPersistenceError;
}

type UseCaseError = IListReviewAssignmentsUseCaseErrors[keyof IListReviewAssignmentsUseCaseErrors];

export interface IListReviewAssignmentsUseCase {
    execute(input: ListReviewAssignmentsInput): Promise<Result<AssignmentEntry[], UseCaseError>>;
}

export const ListReviewAssignmentsUseCase = createAbstraction<IListReviewAssignmentsUseCase>(
    "ListReviewAssignmentsUseCase"
);

export namespace ListReviewAssignmentsUseCase {
    export type Interface = IListReviewAssignmentsUseCase;
    export type Input = ListReviewAssignmentsInput;
    export type Error = UseCaseError;
    export type Return = Promise<Result<AssignmentEntry[], UseCaseError>>;
}
