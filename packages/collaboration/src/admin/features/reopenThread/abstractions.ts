import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { CollabThreadNotAuthorizedError } from "~/admin/domain/errors.js";
import type { CollabThreadNotFoundError } from "~/admin/domain/errors.js";
import type { CollabThread } from "~/admin/types.js";

export interface IReopenThreadParams {
    id: string;
}

export interface IReopenThreadErrors {
    notFound: CollabThreadNotFoundError;
    notAuthorized: CollabThreadNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IReopenThreadErrors[keyof IReopenThreadErrors];

/**
 * Reopens a resolved thread.
 */
export interface IReopenThreadUseCase {
    execute(params: IReopenThreadParams): Promise<Result<CollabThread, UseCaseError>>;
}

export const ReopenThreadUseCase = createAbstraction<IReopenThreadUseCase>(
    "Collaboration/ReopenThreadUseCase"
);

export namespace ReopenThreadUseCase {
    export type Interface = IReopenThreadUseCase;
    export type Params = IReopenThreadParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<CollabThread, UseCaseError>>;
}
