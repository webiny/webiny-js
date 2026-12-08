import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { CmsModel } from "~/types.js";
import type { EntryActionCancelledError } from "~/domain/contentEntry/errors.js";
import type { EntryNotAuthorizedError } from "~/domain/contentEntry/errors.js";
import type { EntryNotFoundError } from "~/domain/contentEntry/errors.js";

export interface IPermanentlyDeleteEntryParams {
    model: CmsModel;
    id: string;
}

// Gateway

export interface IPermanentlyDeleteEntryGateway {
    execute(params: IPermanentlyDeleteEntryParams): Promise<void>;
}

export const PermanentlyDeleteEntryGateway = createAbstraction<IPermanentlyDeleteEntryGateway>(
    "PermanentlyDeleteEntryGateway"
);

export namespace PermanentlyDeleteEntryGateway {
    export type Interface = IPermanentlyDeleteEntryGateway;
    export type Params = IPermanentlyDeleteEntryParams;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<void>;
}

// Repository

export interface IPermanentlyDeleteEntryRepositoryErrors {
    notFound: EntryNotFoundError;
    notAuthorized: EntryNotAuthorizedError;
    domain: DomainError;
}

type RepositoryError =
    IPermanentlyDeleteEntryRepositoryErrors[keyof IPermanentlyDeleteEntryRepositoryErrors];

export interface IPermanentlyDeleteEntryRepository {
    execute(params: IPermanentlyDeleteEntryParams): Promise<Result<void, RepositoryError>>;
}

export const PermanentlyDeleteEntryRepository =
    createAbstraction<IPermanentlyDeleteEntryRepository>("PermanentlyDeleteEntryRepository");

export namespace PermanentlyDeleteEntryRepository {
    export type Interface = IPermanentlyDeleteEntryRepository;
    export type Params = IPermanentlyDeleteEntryParams;
    export type Error = RepositoryError;
    export type Return = Promise<Result<void, RepositoryError>>;
}

// UseCase

export interface IPermanentlyDeleteEntryErrors {
    notFound: EntryNotFoundError;
    notAuthorized: EntryNotAuthorizedError;
    // A decorator's confirmation dialog was dismissed (for example the workflows review warning).
    cancelled: EntryActionCancelledError;
    domain: DomainError;
}

type UseCaseError = IPermanentlyDeleteEntryErrors[keyof IPermanentlyDeleteEntryErrors];

export interface IPermanentlyDeleteEntryUseCase {
    execute(params: IPermanentlyDeleteEntryParams): Promise<Result<void, UseCaseError>>;
}

export const PermanentlyDeleteEntryUseCase = createAbstraction<IPermanentlyDeleteEntryUseCase>(
    "PermanentlyDeleteEntryUseCase"
);

export namespace PermanentlyDeleteEntryUseCase {
    export type Interface = IPermanentlyDeleteEntryUseCase;
    export type Params = IPermanentlyDeleteEntryParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<void, UseCaseError>>;
}
