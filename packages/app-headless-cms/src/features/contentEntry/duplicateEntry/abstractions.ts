import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { CmsContentEntry } from "~/types.js";
import type { CmsModel } from "~/types.js";
import type { EntryNotAuthorizedError } from "~/domain/contentEntry/errors.js";
import type { EntryNotFoundError } from "~/domain/contentEntry/errors.js";
import type { EntryValidationError } from "~/domain/contentEntry/errors.js";

export interface IDuplicateEntryParams {
    model: CmsModel;
    revisionId: string;
}

// Gateway

export interface IDuplicateEntryGateway {
    // `null` when the API answers with no entry and no error.
    execute(params: IDuplicateEntryParams): Promise<CmsContentEntry | null>;
}

export const DuplicateEntryGateway =
    createAbstraction<IDuplicateEntryGateway>("DuplicateEntryGateway");

export namespace DuplicateEntryGateway {
    export type Interface = IDuplicateEntryGateway;
    export type Params = IDuplicateEntryParams;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<CmsContentEntry | null>;
}

// Repository

export interface IDuplicateEntryRepositoryErrors {
    validation: EntryValidationError;
    notFound: EntryNotFoundError;
    notAuthorized: EntryNotAuthorizedError;
    domain: DomainError;
}

type RepositoryError = IDuplicateEntryRepositoryErrors[keyof IDuplicateEntryRepositoryErrors];

export interface IDuplicateEntryRepository {
    execute(params: IDuplicateEntryParams): Promise<Result<CmsContentEntry, RepositoryError>>;
}

export const DuplicateEntryRepository = createAbstraction<IDuplicateEntryRepository>(
    "DuplicateEntryRepository"
);

export namespace DuplicateEntryRepository {
    export type Interface = IDuplicateEntryRepository;
    export type Params = IDuplicateEntryParams;
    export type Error = RepositoryError;
    export type Return = Promise<Result<CmsContentEntry, RepositoryError>>;
}

// UseCase

export interface IDuplicateEntryErrors {
    validation: EntryValidationError;
    notFound: EntryNotFoundError;
    notAuthorized: EntryNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IDuplicateEntryErrors[keyof IDuplicateEntryErrors];

export interface IDuplicateEntryUseCase {
    execute(params: IDuplicateEntryParams): Promise<Result<CmsContentEntry, UseCaseError>>;
}

export const DuplicateEntryUseCase =
    createAbstraction<IDuplicateEntryUseCase>("DuplicateEntryUseCase");

export namespace DuplicateEntryUseCase {
    export type Interface = IDuplicateEntryUseCase;
    export type Params = IDuplicateEntryParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<CmsContentEntry, UseCaseError>>;
}
