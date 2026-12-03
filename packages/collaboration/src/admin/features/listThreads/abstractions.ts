import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { CollabThreadNotAuthorizedError } from "~/admin/domain/errors.js";
import type { CollaborationGateway } from "~/admin/features/api/abstractions.js";
import type { ListThreadsWhere } from "~/admin/types.js";

export interface IListThreadsParams {
    where: ListThreadsWhere;
    options?: CollaborationGateway.ListOptions;
}

export interface IListThreadsErrors {
    notAuthorized: CollabThreadNotAuthorizedError;
    gateway: GatewayError;
}

type UseCaseError = IListThreadsErrors[keyof IListThreadsErrors];

/**
 * Lists the comment threads on a piece of content.
 */
export interface IListThreadsUseCase {
    execute(
        params: IListThreadsParams
    ): Promise<Result<CollaborationGateway.ListResult, UseCaseError>>;
}

export const ListThreadsUseCase = createAbstraction<IListThreadsUseCase>(
    "Collaboration/ListThreadsUseCase"
);

export namespace ListThreadsUseCase {
    export type Interface = IListThreadsUseCase;
    export type Params = IListThreadsParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<CollaborationGateway.ListResult, UseCaseError>>;
}
