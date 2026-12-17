import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { ReviewPersistenceError } from "~/api/domain/review/errors.js";

export interface ReviewCandidateTeam {
    id: string;
    name: string;
}

export interface ListReviewCandidateTeamsInput {
    teamIds: string[];
}

export interface IListReviewCandidateTeamsUseCaseErrors {
    persistence: ReviewPersistenceError;
}

type UseCaseError =
    IListReviewCandidateTeamsUseCaseErrors[keyof IListReviewCandidateTeamsUseCaseErrors];

export interface IListReviewCandidateTeamsUseCase {
    execute(
        input: ListReviewCandidateTeamsInput
    ): Promise<Result<ReviewCandidateTeam[], UseCaseError>>;
}

export const ListReviewCandidateTeamsUseCase = createAbstraction<IListReviewCandidateTeamsUseCase>(
    "ListReviewCandidateTeamsUseCase"
);

export namespace ListReviewCandidateTeamsUseCase {
    export type Interface = IListReviewCandidateTeamsUseCase;
    export type Input = ListReviewCandidateTeamsInput;
    export type Error = UseCaseError;
    export type Return = Promise<Result<ReviewCandidateTeam[], UseCaseError>>;
}
