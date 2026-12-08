import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { CmsContentEntry } from "~/types.js";
import type { CmsModel } from "~/types.js";
import type { EntryNotAuthorizedError } from "~/domain/contentEntry/errors.js";
import type { EntryNotFoundError } from "~/domain/contentEntry/errors.js";

export interface IRestoreFromTrashParams {
    model: CmsModel;
    id: string;
}

// Gateway

export interface IRestoreFromTrashGateway {
    // `null` when the API answers with no entry and no error.
    execute(params: IRestoreFromTrashParams): Promise<CmsContentEntry | null>;
}

export const RestoreFromTrashGateway =
    createAbstraction<IRestoreFromTrashGateway>("RestoreFromTrashGateway");

export namespace RestoreFromTrashGateway {
    export type Interface = IRestoreFromTrashGateway;
    export type Params = IRestoreFromTrashParams;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<CmsContentEntry | null>;
}

// Repository

export interface IRestoreFromTrashRepositoryErrors {
    notFound: EntryNotFoundError;
    notAuthorized: EntryNotAuthorizedError;
    domain: DomainError;
}

type RepositoryError = IRestoreFromTrashRepositoryErrors[keyof IRestoreFromTrashRepositoryErrors];

export interface IRestoreFromTrashRepository {
    execute(params: IRestoreFromTrashParams): Promise<Result<CmsContentEntry, RepositoryError>>;
}

export const RestoreFromTrashRepository = createAbstraction<IRestoreFromTrashRepository>(
    "RestoreFromTrashRepository"
);

export namespace RestoreFromTrashRepository {
    export type Interface = IRestoreFromTrashRepository;
    export type Params = IRestoreFromTrashParams;
    export type Error = RepositoryError;
    export type Return = Promise<Result<CmsContentEntry, RepositoryError>>;
}

// UseCase

export interface IRestoreFromTrashErrors {
    notFound: EntryNotFoundError;
    notAuthorized: EntryNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IRestoreFromTrashErrors[keyof IRestoreFromTrashErrors];

export interface IRestoreFromTrashUseCase {
    execute(params: IRestoreFromTrashParams): Promise<Result<CmsContentEntry, UseCaseError>>;
}

export const RestoreFromTrashUseCase =
    createAbstraction<IRestoreFromTrashUseCase>("RestoreFromTrashUseCase");

export namespace RestoreFromTrashUseCase {
    export type Interface = IRestoreFromTrashUseCase;
    export type Params = IRestoreFromTrashParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<CmsContentEntry, UseCaseError>>;
}
