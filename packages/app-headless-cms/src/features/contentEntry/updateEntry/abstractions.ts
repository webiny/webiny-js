import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { CmsContentEntry } from "~/types.js";
import type { CmsModel } from "~/types.js";
import type { EntryLockedError } from "~/domain/contentEntry/errors.js";
import type { EntryNotAuthorizedError } from "~/domain/contentEntry/errors.js";
import type { EntryNotFoundError } from "~/domain/contentEntry/errors.js";
import type { EntryValidationError } from "~/domain/contentEntry/errors.js";

export interface IUpdateEntryParams {
    model: CmsModel;
    revisionId: string;
    data: Record<string, unknown>;
    options?: { skipValidation?: boolean };
}

// Gateway

export interface IUpdateEntryGateway {
    // `null` when the API answers with no entry and no error.
    execute(params: IUpdateEntryParams): Promise<CmsContentEntry | null>;
}

export const UpdateEntryGateway = createAbstraction<IUpdateEntryGateway>("UpdateEntryGateway");

export namespace UpdateEntryGateway {
    export type Interface = IUpdateEntryGateway;
    export type Params = IUpdateEntryParams;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<CmsContentEntry | null>;
}

// Repository

export interface IUpdateEntryRepositoryErrors {
    validation: EntryValidationError;
    notFound: EntryNotFoundError;
    locked: EntryLockedError;
    notAuthorized: EntryNotAuthorizedError;
    domain: DomainError;
}

type RepositoryError = IUpdateEntryRepositoryErrors[keyof IUpdateEntryRepositoryErrors];

export interface IUpdateEntryRepository {
    execute(params: IUpdateEntryParams): Promise<Result<CmsContentEntry, RepositoryError>>;
}

export const UpdateEntryRepository =
    createAbstraction<IUpdateEntryRepository>("UpdateEntryRepository");

export namespace UpdateEntryRepository {
    export type Interface = IUpdateEntryRepository;
    export type Params = IUpdateEntryParams;
    export type Error = RepositoryError;
    export type Return = Promise<Result<CmsContentEntry, RepositoryError>>;
}

// UseCase

export interface IUpdateEntryErrors {
    validation: EntryValidationError;
    notFound: EntryNotFoundError;
    locked: EntryLockedError;
    notAuthorized: EntryNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IUpdateEntryErrors[keyof IUpdateEntryErrors];

export interface IUpdateEntryUseCase {
    execute(params: IUpdateEntryParams): Promise<Result<CmsContentEntry, UseCaseError>>;
}

export const UpdateEntryUseCase = createAbstraction<IUpdateEntryUseCase>("UpdateEntryUseCase");

export namespace UpdateEntryUseCase {
    export type Interface = IUpdateEntryUseCase;
    export type Params = IUpdateEntryParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<CmsContentEntry, UseCaseError>>;
}
