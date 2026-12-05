import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { FolderDto } from "~/domain/folder/FolderDto.js";
import type { FolderNotAuthorizedError } from "~/domain/folder/errors.js";
import type { FolderPersistenceError } from "~/domain/folder/errors.js";

// Use Case

export interface IListFoldersByParentIdsErrors {
    notAuthorized: FolderNotAuthorizedError;
    persistence: FolderPersistenceError;
    domain: DomainError;
}

type UseCaseError = IListFoldersByParentIdsErrors[keyof IListFoldersByParentIdsErrors];

export interface IListFoldersByParentIdsUseCase {
    execute: (parentIds?: string[]) => Promise<Result<void, UseCaseError>>;
}

export const ListFoldersByParentIdsUseCase = createAbstraction<IListFoldersByParentIdsUseCase>(
    "ListFoldersByParentIdsUseCase"
);

export namespace ListFoldersByParentIdsUseCase {
    export type Interface = IListFoldersByParentIdsUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<void, UseCaseError>>;
}

// Repository

export interface IListFoldersByParentIdsRepositoryErrors {
    notAuthorized: FolderNotAuthorizedError;
    persistence: FolderPersistenceError;
    domain: DomainError;
}

type RepositoryError =
    IListFoldersByParentIdsRepositoryErrors[keyof IListFoldersByParentIdsRepositoryErrors];

export interface IListFoldersByParentIdsRepository {
    execute: (parentIds: string[]) => Promise<Result<void, RepositoryError>>;
}

export const ListFoldersByParentIdsRepository =
    createAbstraction<IListFoldersByParentIdsRepository>("ListFoldersByParentIdsRepository");

export namespace ListFoldersByParentIdsRepository {
    export type Interface = IListFoldersByParentIdsRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<void, RepositoryError>>;
}

// Gateway

export interface IListFoldersByParentIdsGateway {
    execute: (type: string, parentIds: string[]) => Promise<FolderDto[]>;
}

export const ListFoldersByParentIdsGateway = createAbstraction<IListFoldersByParentIdsGateway>(
    "ListFoldersByParentIdsGateway"
);

export namespace ListFoldersByParentIdsGateway {
    export type Interface = IListFoldersByParentIdsGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<FolderDto[]>;
}
