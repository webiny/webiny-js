import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { Folder } from "~/domain/folder/Folder.js";
import type { FolderDto } from "~/domain/folder/FolderDto.js";
import type { FolderNotFoundError } from "~/domain/folder/errors.js";
import type { FolderNotAuthorizedError } from "~/domain/folder/errors.js";
import type { FolderPersistenceError } from "~/domain/folder/errors.js";

// Use Case

export interface IGetFolderErrors {
    notFound: FolderNotFoundError;
    notAuthorized: FolderNotAuthorizedError;
    persistence: FolderPersistenceError;
    domain: DomainError;
}

type UseCaseError = IGetFolderErrors[keyof IGetFolderErrors];

export interface IGetFolderUseCase {
    execute: (id: string) => Promise<Result<Folder, UseCaseError>>;
}

export const GetFolderUseCase = createAbstraction<IGetFolderUseCase>("GetFolderUseCase");

export namespace GetFolderUseCase {
    export type Interface = IGetFolderUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<Folder, UseCaseError>>;
}

// Repository

export interface IGetFolderRepositoryErrors {
    notFound: FolderNotFoundError;
    notAuthorized: FolderNotAuthorizedError;
    persistence: FolderPersistenceError;
    domain: DomainError;
}

type RepositoryError = IGetFolderRepositoryErrors[keyof IGetFolderRepositoryErrors];

export interface IGetFolderRepository {
    execute: (id: string) => Promise<Result<Folder, RepositoryError>>;
}

export const GetFolderRepository = createAbstraction<IGetFolderRepository>("GetFolderRepository");

export namespace GetFolderRepository {
    export type Interface = IGetFolderRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<Folder, RepositoryError>>;
}

// Gateway

export interface IGetFolderGateway {
    // `null` when the API answers with no folder and no error.
    execute: (id: string) => Promise<FolderDto | null>;
}

export const GetFolderGateway = createAbstraction<IGetFolderGateway>("GetFolderGateway");

export namespace GetFolderGateway {
    export type Interface = IGetFolderGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<FolderDto | null>;
}
