import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { CollabAnchorNotFoundError } from "~/admin/domain/errors.js";
import type { CollabResolverNotFoundError } from "~/admin/domain/errors.js";
import type { CollabThreadNotAuthorizedError } from "~/admin/domain/errors.js";
import type { CollabThreadValidationError } from "~/admin/domain/errors.js";
import type { CollabThread } from "~/admin/types.js";
import type { CreateThreadInput } from "~/admin/types.js";

export type ICreateThreadParams = CreateThreadInput;

export interface ICreateThreadErrors {
    validation: CollabThreadValidationError;
    anchorNotFound: CollabAnchorNotFoundError;
    resolverNotFound: CollabResolverNotFoundError;
    notAuthorized: CollabThreadNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = ICreateThreadErrors[keyof ICreateThreadErrors];

/**
 * Starts a comment thread, anchored to a field or to the whole entry.
 */
export interface ICreateThreadUseCase {
    execute(params: ICreateThreadParams): Promise<Result<CollabThread, UseCaseError>>;
}

export const CreateThreadUseCase = createAbstraction<ICreateThreadUseCase>(
    "Collaboration/CreateThreadUseCase"
);

export namespace CreateThreadUseCase {
    export type Interface = ICreateThreadUseCase;
    export type Params = ICreateThreadParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<CollabThread, UseCaseError>>;
}
