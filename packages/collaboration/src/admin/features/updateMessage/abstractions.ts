import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { CollabMessageNotFoundError } from "~/admin/domain/errors.js";
import type { CollabThreadNotAuthorizedError } from "~/admin/domain/errors.js";
import type { CollabThreadValidationError } from "~/admin/domain/errors.js";
import type { CollabMessage } from "~/admin/types.js";

export interface IUpdateMessageParams {
    threadId: string;
    messageId: string;
    body: string;
}

export interface IUpdateMessageErrors {
    notFound: CollabMessageNotFoundError;
    validation: CollabThreadValidationError;
    notAuthorized: CollabThreadNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IUpdateMessageErrors[keyof IUpdateMessageErrors];

/**
 * Edits the body of a message.
 */
export interface IUpdateMessageUseCase {
    execute(params: IUpdateMessageParams): Promise<Result<CollabMessage, UseCaseError>>;
}

export const UpdateMessageUseCase = createAbstraction<IUpdateMessageUseCase>(
    "Collaboration/UpdateMessageUseCase"
);

export namespace UpdateMessageUseCase {
    export type Interface = IUpdateMessageUseCase;
    export type Params = IUpdateMessageParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<CollabMessage, UseCaseError>>;
}
