import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { EntryNotAuthorizedError } from "~/domain/contentEntry/errors.js";

export interface CmsEntriesReader {
    id: string;
    displayName: string;
}

// Gateway.

export interface IListUsersWhoCanReadEntriesGateway {
    execute(modelId: string): Promise<CmsEntriesReader[]>;
}

export const ListUsersWhoCanReadEntriesGateway =
    createAbstraction<IListUsersWhoCanReadEntriesGateway>("ListUsersWhoCanReadEntriesGateway");

export namespace ListUsersWhoCanReadEntriesGateway {
    export type Interface = IListUsersWhoCanReadEntriesGateway;
    // Thrown, never returned: the use case turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<CmsEntriesReader[]>;
}

// UseCase.

export interface IListUsersWhoCanReadEntriesErrors {
    notAuthorized: EntryNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IListUsersWhoCanReadEntriesErrors[keyof IListUsersWhoCanReadEntriesErrors];

/**
 * Lists the users who can read the given model's entries, by ID and name. The entry list offers
 * them as authors to filter by.
 */
export interface IListUsersWhoCanReadEntriesUseCase {
    execute(modelId: string): Promise<Result<CmsEntriesReader[], UseCaseError>>;
}

export const ListUsersWhoCanReadEntriesUseCase =
    createAbstraction<IListUsersWhoCanReadEntriesUseCase>("ListUsersWhoCanReadEntriesUseCase");

export namespace ListUsersWhoCanReadEntriesUseCase {
    export type Interface = IListUsersWhoCanReadEntriesUseCase;
    export type Reader = CmsEntriesReader;
    export type Error = UseCaseError;
    export type Return = Promise<Result<CmsEntriesReader[], UseCaseError>>;
}
