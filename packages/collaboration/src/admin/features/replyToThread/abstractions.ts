import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { CollabThreadNotAuthorizedError } from "~/admin/domain/errors.js";
import type { CollabThreadNotFoundError } from "~/admin/domain/errors.js";
import type { CollabThreadValidationError } from "~/admin/domain/errors.js";
import type { CollabMessage } from "~/admin/types.js";

export interface IReplyToThreadParams {
    threadId: string;
    body: string;
    mentions?: string[];
}

export interface IReplyToThreadErrors {
    notFound: CollabThreadNotFoundError;
    validation: CollabThreadValidationError;
    notAuthorized: CollabThreadNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IReplyToThreadErrors[keyof IReplyToThreadErrors];

/**
 * Adds a reply to a thread.
 */
export interface IReplyToThreadUseCase {
    execute(params: IReplyToThreadParams): Promise<Result<CollabMessage, UseCaseError>>;
}

export const ReplyToThreadUseCase = createAbstraction<IReplyToThreadUseCase>(
    "Collaboration/ReplyToThreadUseCase"
);

export namespace ReplyToThreadUseCase {
    export type Interface = IReplyToThreadUseCase;
    export type Params = IReplyToThreadParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<CollabMessage, UseCaseError>>;
}
