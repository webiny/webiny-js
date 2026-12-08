import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { CollabThreadNotAuthorizedError } from "~/admin/domain/errors.js";
import type { CollabThreadNotFoundError } from "~/admin/domain/errors.js";

export interface IDeleteThreadParams {
    id: string;
}

export interface IDeleteThreadErrors {
    notFound: CollabThreadNotFoundError;
    notAuthorized: CollabThreadNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IDeleteThreadErrors[keyof IDeleteThreadErrors];

/**
 * Deletes a thread with all its messages.
 */
export interface IDeleteThreadUseCase {
    execute(params: IDeleteThreadParams): Promise<Result<void, UseCaseError>>;
}

export const DeleteThreadUseCase = createAbstraction<IDeleteThreadUseCase>(
    "Collaboration/DeleteThreadUseCase"
);

export namespace DeleteThreadUseCase {
    export type Interface = IDeleteThreadUseCase;
    export type Params = IDeleteThreadParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<void, UseCaseError>>;
}
