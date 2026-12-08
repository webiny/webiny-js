import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { CmsContentEntry } from "~/types.js";
import type { CmsModel } from "~/types.js";
import type { EntryNotAuthorizedError } from "~/domain/contentEntry/errors.js";
import type { EntryNotFoundError } from "~/domain/contentEntry/errors.js";

// Extension point for field selection

export interface IGetEntryGraphQLFieldSelection {
    getSelection(): string[];
}

export const GetEntryGraphQLFieldSelection = createAbstraction<IGetEntryGraphQLFieldSelection>(
    "GetEntryGraphQLFieldSelection"
);

export namespace GetEntryGraphQLFieldSelection {
    export type Interface = IGetEntryGraphQLFieldSelection;
}

export interface IGetEntryParams {
    model: CmsModel;
    id: string;
}

// Gateway

export interface IGetEntryGateway {
    // `null` when the API answers with no entry and no error.
    execute(params: IGetEntryParams): Promise<CmsContentEntry | null>;
}

export const GetEntryGateway = createAbstraction<IGetEntryGateway>("GetEntryGateway");

export namespace GetEntryGateway {
    export type Interface = IGetEntryGateway;
    export type Params = IGetEntryParams;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<CmsContentEntry | null>;
}

// Repository

export interface IGetEntryRepositoryErrors {
    notFound: EntryNotFoundError;
    notAuthorized: EntryNotAuthorizedError;
    domain: DomainError;
}

type RepositoryError = IGetEntryRepositoryErrors[keyof IGetEntryRepositoryErrors];

export interface IGetEntryRepository {
    execute(params: IGetEntryParams): Promise<Result<CmsContentEntry, RepositoryError>>;
}

export const GetEntryRepository = createAbstraction<IGetEntryRepository>("GetEntryRepository");

export namespace GetEntryRepository {
    export type Interface = IGetEntryRepository;
    export type Params = IGetEntryParams;
    export type Error = RepositoryError;
    export type Return = Promise<Result<CmsContentEntry, RepositoryError>>;
}

// UseCase

export interface IGetEntryErrors {
    notFound: EntryNotFoundError;
    notAuthorized: EntryNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IGetEntryErrors[keyof IGetEntryErrors];

export interface IGetEntryUseCase {
    execute(params: IGetEntryParams): Promise<Result<CmsContentEntry, UseCaseError>>;
}

export const GetEntryUseCase = createAbstraction<IGetEntryUseCase>("GetEntryUseCase");

export namespace GetEntryUseCase {
    export type Interface = IGetEntryUseCase;
    export type Params = IGetEntryParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<CmsContentEntry, UseCaseError>>;
}
