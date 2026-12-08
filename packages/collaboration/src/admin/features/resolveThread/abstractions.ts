import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { CollabThreadNotAuthorizedError } from "~/admin/domain/errors.js";
import type { CollabThreadNotFoundError } from "~/admin/domain/errors.js";
import type { CollabThread } from "~/admin/types.js";

export interface IResolveThreadParams {
    id: string;
}

export interface IResolveThreadErrors {
    notFound: CollabThreadNotFoundError;
    notAuthorized: CollabThreadNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IResolveThreadErrors[keyof IResolveThreadErrors];

/**
 * Marks a thread as resolved.
 */
export interface IResolveThreadUseCase {
    execute(params: IResolveThreadParams): Promise<Result<CollabThread, UseCaseError>>;
}

export const ResolveThreadUseCase = createAbstraction<IResolveThreadUseCase>(
    "Collaboration/ResolveThreadUseCase"
);

export namespace ResolveThreadUseCase {
    export type Interface = IResolveThreadUseCase;
    export type Params = IResolveThreadParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<CollabThread, UseCaseError>>;
}
