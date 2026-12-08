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

export interface IPublishEntryParams {
    model: CmsModel;
    revisionId: string;
}

// Gateway

export interface IPublishEntryGateway {
    // `null` when the API answers with no entry and no error.
    execute(params: IPublishEntryParams): Promise<CmsContentEntry | null>;
}

export const PublishEntryGateway = createAbstraction<IPublishEntryGateway>("PublishEntryGateway");

export namespace PublishEntryGateway {
    export type Interface = IPublishEntryGateway;
    export type Params = IPublishEntryParams;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<CmsContentEntry | null>;
}

// Repository

export interface IPublishEntryRepositoryErrors {
    validation: EntryValidationError;
    notFound: EntryNotFoundError;
    locked: EntryLockedError;
    notAuthorized: EntryNotAuthorizedError;
    domain: DomainError;
}

type RepositoryError = IPublishEntryRepositoryErrors[keyof IPublishEntryRepositoryErrors];

export interface IPublishEntryRepository {
    execute(params: IPublishEntryParams): Promise<Result<CmsContentEntry, RepositoryError>>;
}

export const PublishEntryRepository =
    createAbstraction<IPublishEntryRepository>("PublishEntryRepository");

export namespace PublishEntryRepository {
    export type Interface = IPublishEntryRepository;
    export type Params = IPublishEntryParams;
    export type Error = RepositoryError;
    export type Return = Promise<Result<CmsContentEntry, RepositoryError>>;
}

// UseCase

export interface IPublishEntryErrors {
    validation: EntryValidationError;
    notFound: EntryNotFoundError;
    locked: EntryLockedError;
    notAuthorized: EntryNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IPublishEntryErrors[keyof IPublishEntryErrors];

export interface IPublishEntryUseCase {
    execute(params: IPublishEntryParams): Promise<Result<CmsContentEntry, UseCaseError>>;
}

export const PublishEntryUseCase = createAbstraction<IPublishEntryUseCase>("PublishEntryUseCase");

export namespace PublishEntryUseCase {
    export type Interface = IPublishEntryUseCase;
    export type Params = IPublishEntryParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<CmsContentEntry, UseCaseError>>;
}
