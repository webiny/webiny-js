import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type {
    CollabMessageNotFoundError,
    CollabThreadNotAuthorizedError,
    CollabThreadValidationError
} from "~/admin/domain/errors.js";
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
    gateway: GatewayError;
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
