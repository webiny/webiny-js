import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { CollabUser } from "~/admin/types.js";

export interface IListMentionableUsersErrors {
    gateway: GatewayError;
}

type UseCaseError = IListMentionableUsersErrors[keyof IListMentionableUsersErrors];

/**
 * Lists the tenant members that can be @mentioned.
 */
export interface IListMentionableUsersUseCase {
    execute(): Promise<Result<CollabUser[], UseCaseError>>;
}

export const ListMentionableUsersUseCase = createAbstraction<IListMentionableUsersUseCase>(
    "Collaboration/ListMentionableUsersUseCase"
);

export namespace ListMentionableUsersUseCase {
    export type Interface = IListMentionableUsersUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<CollabUser[], UseCaseError>>;
}
