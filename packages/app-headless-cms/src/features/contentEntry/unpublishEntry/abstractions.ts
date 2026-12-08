import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { CmsContentEntry } from "~/types.js";
import type { CmsModel } from "~/types.js";
import type { EntryLockedError } from "~/domain/contentEntry/errors.js";
import type { EntryNotAuthorizedError } from "~/domain/contentEntry/errors.js";
import type { EntryNotFoundError } from "~/domain/contentEntry/errors.js";

export interface IUnpublishEntryParams {
    model: CmsModel;
    revisionId: string;
}

// Gateway

export interface IUnpublishEntryGateway {
    // `null` when the API answers with no entry and no error.
    execute(params: IUnpublishEntryParams): Promise<CmsContentEntry | null>;
}

export const UnpublishEntryGateway =
    createAbstraction<IUnpublishEntryGateway>("UnpublishEntryGateway");

export namespace UnpublishEntryGateway {
    export type Interface = IUnpublishEntryGateway;
    export type Params = IUnpublishEntryParams;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<CmsContentEntry | null>;
}

// Repository

export interface IUnpublishEntryRepositoryErrors {
    notFound: EntryNotFoundError;
    locked: EntryLockedError;
    notAuthorized: EntryNotAuthorizedError;
    domain: DomainError;
}

type RepositoryError = IUnpublishEntryRepositoryErrors[keyof IUnpublishEntryRepositoryErrors];

export interface IUnpublishEntryRepository {
    execute(params: IUnpublishEntryParams): Promise<Result<CmsContentEntry, RepositoryError>>;
}

export const UnpublishEntryRepository = createAbstraction<IUnpublishEntryRepository>(
    "UnpublishEntryRepository"
);

export namespace UnpublishEntryRepository {
    export type Interface = IUnpublishEntryRepository;
    export type Params = IUnpublishEntryParams;
    export type Error = RepositoryError;
    export type Return = Promise<Result<CmsContentEntry, RepositoryError>>;
}

// UseCase

export interface IUnpublishEntryErrors {
    notFound: EntryNotFoundError;
    locked: EntryLockedError;
    notAuthorized: EntryNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IUnpublishEntryErrors[keyof IUnpublishEntryErrors];

export interface IUnpublishEntryUseCase {
    execute(params: IUnpublishEntryParams): Promise<Result<CmsContentEntry, UseCaseError>>;
}

export const UnpublishEntryUseCase =
    createAbstraction<IUnpublishEntryUseCase>("UnpublishEntryUseCase");

export namespace UnpublishEntryUseCase {
    export type Interface = IUnpublishEntryUseCase;
    export type Params = IUnpublishEntryParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<CmsContentEntry, UseCaseError>>;
}
