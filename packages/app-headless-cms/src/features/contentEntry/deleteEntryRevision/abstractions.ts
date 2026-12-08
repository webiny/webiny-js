import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { CmsContentEntryRevision } from "~/types.js";
import type { CmsModel } from "~/types.js";
import type { EntryActionCancelledError } from "~/domain/contentEntry/errors.js";
import type { EntryNotAuthorizedError } from "~/domain/contentEntry/errors.js";
import type { EntryNotFoundError } from "~/domain/contentEntry/errors.js";

export interface IDeleteEntryRevisionParams {
    model: CmsModel;
    revisionId: string;
}

export interface IDeleteEntryRevisionResult {
    newLatestRevision: CmsContentEntryRevision | null;
}

// Gateway

export interface IDeleteEntryRevisionGateway {
    execute(params: IDeleteEntryRevisionParams): Promise<void>;
}

export const DeleteEntryRevisionGateway = createAbstraction<IDeleteEntryRevisionGateway>(
    "DeleteEntryRevisionGateway"
);

export namespace DeleteEntryRevisionGateway {
    export type Interface = IDeleteEntryRevisionGateway;
    export type Params = IDeleteEntryRevisionParams;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<void>;
}

// Repository

export interface IDeleteEntryRevisionRepositoryErrors {
    notFound: EntryNotFoundError;
    notAuthorized: EntryNotAuthorizedError;
    domain: DomainError;
}

type RepositoryError =
    IDeleteEntryRevisionRepositoryErrors[keyof IDeleteEntryRevisionRepositoryErrors];

export interface IDeleteEntryRevisionRepository {
    execute(params: IDeleteEntryRevisionParams): Promise<Result<void, RepositoryError>>;
}

export const DeleteEntryRevisionRepository = createAbstraction<IDeleteEntryRevisionRepository>(
    "DeleteEntryRevisionRepository"
);

export namespace DeleteEntryRevisionRepository {
    export type Interface = IDeleteEntryRevisionRepository;
    export type Params = IDeleteEntryRevisionParams;
    export type Error = RepositoryError;
    export type Return = Promise<Result<void, RepositoryError>>;
}

// UseCase

export interface IDeleteEntryRevisionErrors {
    notFound: EntryNotFoundError;
    notAuthorized: EntryNotAuthorizedError;
    // A decorator's confirmation dialog was dismissed (for example the workflows review warning).
    cancelled: EntryActionCancelledError;
    domain: DomainError;
}

type UseCaseError = IDeleteEntryRevisionErrors[keyof IDeleteEntryRevisionErrors];

export interface IDeleteEntryRevisionUseCase {
    execute(params: IDeleteEntryRevisionParams): Promise<Result<void, UseCaseError>>;
}

export const DeleteEntryRevisionUseCase = createAbstraction<IDeleteEntryRevisionUseCase>(
    "DeleteEntryRevisionUseCase"
);

export namespace DeleteEntryRevisionUseCase {
    export type Interface = IDeleteEntryRevisionUseCase;
    export type Params = IDeleteEntryRevisionParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<void, UseCaseError>>;
}
