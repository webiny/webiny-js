import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type {
    CollabMessageNotFoundError,
    CollabThreadNotAuthorizedError
} from "~/admin/domain/errors.js";

export interface IDeleteMessageParams {
    threadId: string;
    messageId: string;
}

export interface IDeleteMessageErrors {
    notFound: CollabMessageNotFoundError;
    notAuthorized: CollabThreadNotAuthorizedError;
    gateway: GatewayError;
}

type UseCaseError = IDeleteMessageErrors[keyof IDeleteMessageErrors];

/**
 * Deletes a message from a thread.
 */
export interface IDeleteMessageUseCase {
    execute(params: IDeleteMessageParams): Promise<Result<void, UseCaseError>>;
}

export const DeleteMessageUseCase = createAbstraction<IDeleteMessageUseCase>(
    "Collaboration/DeleteMessageUseCase"
);

export namespace DeleteMessageUseCase {
    export type Interface = IDeleteMessageUseCase;
    export type Params = IDeleteMessageParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<void, UseCaseError>>;
}
