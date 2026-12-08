import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { CmsModel } from "~/types.js";
import type { EntryNotAuthorizedError } from "~/domain/contentEntry/errors.js";
import type { EntryNotFoundError } from "~/domain/contentEntry/errors.js";

export interface IMoveEntryParams {
    model: CmsModel;
    id: string;
    folderId: string;
}

// Gateway

export interface IMoveEntryGateway {
    execute(params: IMoveEntryParams): Promise<void>;
}

export const MoveEntryGateway = createAbstraction<IMoveEntryGateway>("MoveEntryGateway");

export namespace MoveEntryGateway {
    export type Interface = IMoveEntryGateway;
    export type Params = IMoveEntryParams;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<void>;
}

// Repository

export interface IMoveEntryRepositoryErrors {
    notFound: EntryNotFoundError;
    notAuthorized: EntryNotAuthorizedError;
    domain: DomainError;
}

type RepositoryError = IMoveEntryRepositoryErrors[keyof IMoveEntryRepositoryErrors];

export interface IMoveEntryRepository {
    execute(params: IMoveEntryParams): Promise<Result<void, RepositoryError>>;
}

export const MoveEntryRepository = createAbstraction<IMoveEntryRepository>("MoveEntryRepository");

export namespace MoveEntryRepository {
    export type Interface = IMoveEntryRepository;
    export type Params = IMoveEntryParams;
    export type Error = RepositoryError;
    export type Return = Promise<Result<void, RepositoryError>>;
}

// UseCase

export interface IMoveEntryErrors {
    notFound: EntryNotFoundError;
    notAuthorized: EntryNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IMoveEntryErrors[keyof IMoveEntryErrors];

export interface IMoveEntryUseCase {
    execute(params: IMoveEntryParams): Promise<Result<void, UseCaseError>>;
}

export const MoveEntryUseCase = createAbstraction<IMoveEntryUseCase>("MoveEntryUseCase");

export namespace MoveEntryUseCase {
    export type Interface = IMoveEntryUseCase;
    export type Params = IMoveEntryParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<void, UseCaseError>>;
}
