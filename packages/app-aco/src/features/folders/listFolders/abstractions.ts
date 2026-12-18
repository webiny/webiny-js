import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { FolderDto } from "~/domain/folder/FolderDto.js";
import type { FolderNotAuthorizedError } from "~/domain/folder/errors.js";
import type { FolderPersistenceError } from "~/domain/folder/errors.js";

// Use Case

export interface IListFoldersErrors {
    notAuthorized: FolderNotAuthorizedError;
    persistence: FolderPersistenceError;
    domain: DomainError;
}

type UseCaseError = IListFoldersErrors[keyof IListFoldersErrors];

export interface IListFoldersUseCase {
    execute: () => Promise<Result<void, UseCaseError>>;
}

export const ListFoldersUseCase = createAbstraction<IListFoldersUseCase>("ListFoldersUseCase");

export namespace ListFoldersUseCase {
    export type Interface = IListFoldersUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<void, UseCaseError>>;
}

// Repository

export interface IListFoldersRepositoryErrors {
    notAuthorized: FolderNotAuthorizedError;
    persistence: FolderPersistenceError;
    domain: DomainError;
}

type RepositoryError = IListFoldersRepositoryErrors[keyof IListFoldersRepositoryErrors];

export interface IListFoldersRepository {
    execute: () => Promise<Result<void, RepositoryError>>;
}

export const ListFoldersRepository =
    createAbstraction<IListFoldersRepository>("ListFoldersRepository");

export namespace ListFoldersRepository {
    export type Interface = IListFoldersRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<void, RepositoryError>>;
}

// Gateway

export interface IListFoldersGateway {
    execute: (type: string) => Promise<FolderDto[]>;
}

export const ListFoldersGateway = createAbstraction<IListFoldersGateway>("ListFoldersGateway");

export namespace ListFoldersGateway {
    export type Interface = IListFoldersGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<FolderDto[]>;
}
