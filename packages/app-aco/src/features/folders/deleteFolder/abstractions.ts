import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { FolderNotFoundError } from "~/domain/folder/errors.js";
import type { FolderNotEmptyError } from "~/domain/folder/errors.js";
import type { FolderNotAuthorizedError } from "~/domain/folder/errors.js";
import type { FolderPersistenceError } from "~/domain/folder/errors.js";

// Use Case

export interface IDeleteFolderErrors {
    notFound: FolderNotFoundError;
    notEmpty: FolderNotEmptyError;
    notAuthorized: FolderNotAuthorizedError;
    persistence: FolderPersistenceError;
    domain: DomainError;
}

type UseCaseError = IDeleteFolderErrors[keyof IDeleteFolderErrors];

export interface IDeleteFolderUseCase {
    execute: (id: string) => Promise<Result<void, UseCaseError>>;
}

export const DeleteFolderUseCase = createAbstraction<IDeleteFolderUseCase>("DeleteFolderUseCase");

export namespace DeleteFolderUseCase {
    export type Interface = IDeleteFolderUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<void, UseCaseError>>;
}

// Repository

export interface IDeleteFolderRepositoryErrors {
    notFound: FolderNotFoundError;
    notEmpty: FolderNotEmptyError;
    notAuthorized: FolderNotAuthorizedError;
    persistence: FolderPersistenceError;
    domain: DomainError;
}

type RepositoryError = IDeleteFolderRepositoryErrors[keyof IDeleteFolderRepositoryErrors];

export interface IDeleteFolderRepository {
    execute: (id: string) => Promise<Result<void, RepositoryError>>;
}

export const DeleteFolderRepository =
    createAbstraction<IDeleteFolderRepository>("DeleteFolderRepository");

export namespace DeleteFolderRepository {
    export type Interface = IDeleteFolderRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<void, RepositoryError>>;
}

// Gateway

export interface IDeleteFolderGateway {
    execute: (id: string) => Promise<void>;
}

export const DeleteFolderGateway = createAbstraction<IDeleteFolderGateway>("DeleteFolderGateway");

export namespace DeleteFolderGateway {
    export type Interface = IDeleteFolderGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<void>;
}
