import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { CmsModel } from "~/types.js";
import type { EntryActionCancelledError } from "~/domain/contentEntry/errors.js";
import type { EntryLockedError } from "~/domain/contentEntry/errors.js";
import type { EntryNotAuthorizedError } from "~/domain/contentEntry/errors.js";
import type { EntryNotFoundError } from "~/domain/contentEntry/errors.js";

export interface IDeleteEntryParams {
    model: CmsModel;
    id: string;
}

// Gateway

export interface IDeleteEntryGateway {
    execute(params: IDeleteEntryParams): Promise<void>;
}

export const DeleteEntryGateway = createAbstraction<IDeleteEntryGateway>("DeleteEntryGateway");

export namespace DeleteEntryGateway {
    export type Interface = IDeleteEntryGateway;
    export type Params = IDeleteEntryParams;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<void>;
}

// Repository

export interface IDeleteEntryRepositoryErrors {
    notFound: EntryNotFoundError;
    locked: EntryLockedError;
    notAuthorized: EntryNotAuthorizedError;
    domain: DomainError;
}

type RepositoryError = IDeleteEntryRepositoryErrors[keyof IDeleteEntryRepositoryErrors];

export interface IDeleteEntryRepository {
    execute(params: IDeleteEntryParams): Promise<Result<void, RepositoryError>>;
}

export const DeleteEntryRepository =
    createAbstraction<IDeleteEntryRepository>("DeleteEntryRepository");

export namespace DeleteEntryRepository {
    export type Interface = IDeleteEntryRepository;
    export type Params = IDeleteEntryParams;
    export type Error = RepositoryError;
    export type Return = Promise<Result<void, RepositoryError>>;
}

// UseCase

export interface IDeleteEntryErrors {
    notFound: EntryNotFoundError;
    locked: EntryLockedError;
    notAuthorized: EntryNotAuthorizedError;
    // A decorator's confirmation dialog was dismissed (for example the workflows review warning).
    cancelled: EntryActionCancelledError;
    domain: DomainError;
}

type UseCaseError = IDeleteEntryErrors[keyof IDeleteEntryErrors];

export interface IDeleteEntryUseCase {
    execute(params: IDeleteEntryParams): Promise<Result<void, UseCaseError>>;
}

export const DeleteEntryUseCase = createAbstraction<IDeleteEntryUseCase>("DeleteEntryUseCase");

export namespace DeleteEntryUseCase {
    export type Interface = IDeleteEntryUseCase;
    export type Params = IDeleteEntryParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<void, UseCaseError>>;
}
