import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type {
    CollabAnchorNotFoundError,
    CollabResolverNotFoundError,
    CollabThreadNotAuthorizedError,
    CollabThreadValidationError
} from "~/admin/domain/errors.js";
import type { CollabThread, CreateThreadInput } from "~/admin/types.js";

export type ICreateThreadParams = CreateThreadInput;

export interface ICreateThreadErrors {
    validation: CollabThreadValidationError;
    anchorNotFound: CollabAnchorNotFoundError;
    resolverNotFound: CollabResolverNotFoundError;
    notAuthorized: CollabThreadNotAuthorizedError;
    gateway: GatewayError;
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
