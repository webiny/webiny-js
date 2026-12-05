import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type {
    CollabThreadNotAuthorizedError,
    CollabThreadNotFoundError
} from "~/admin/domain/errors.js";

export interface IDeleteThreadParams {
    id: string;
}

export interface IDeleteThreadErrors {
    notFound: CollabThreadNotFoundError;
    notAuthorized: CollabThreadNotAuthorizedError;
    gateway: GatewayError;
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
