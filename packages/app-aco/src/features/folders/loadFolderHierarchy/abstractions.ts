import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { FolderDto } from "~/domain/folder/FolderDto.js";
import type { FolderNotFoundError } from "~/domain/folder/errors.js";
import type { FolderNotAuthorizedError } from "~/domain/folder/errors.js";
import type { FolderPersistenceError } from "~/domain/folder/errors.js";

export interface LoadFolderHierarchyGatewayResponse {
    parents: FolderDto[];
    siblings: FolderDto[];
}

// Use Case

export interface ILoadFolderHierarchyErrors {
    notFound: FolderNotFoundError;
    notAuthorized: FolderNotAuthorizedError;
    persistence: FolderPersistenceError;
    domain: DomainError;
}

type UseCaseError = ILoadFolderHierarchyErrors[keyof ILoadFolderHierarchyErrors];

export interface ILoadFolderHierarchyUseCase {
    execute: (id: string) => Promise<Result<void, UseCaseError>>;
}

export const LoadFolderHierarchyUseCase = createAbstraction<ILoadFolderHierarchyUseCase>(
    "LoadFolderHierarchyUseCase"
);

export namespace LoadFolderHierarchyUseCase {
    export type Interface = ILoadFolderHierarchyUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<void, UseCaseError>>;
}

// Repository

export interface ILoadFolderHierarchyRepositoryErrors {
    notFound: FolderNotFoundError;
    notAuthorized: FolderNotAuthorizedError;
    persistence: FolderPersistenceError;
    domain: DomainError;
}

type RepositoryError =
    ILoadFolderHierarchyRepositoryErrors[keyof ILoadFolderHierarchyRepositoryErrors];

export interface ILoadFolderHierarchyRepository {
    execute: (id: string) => Promise<Result<void, RepositoryError>>;
}

export const LoadFolderHierarchyRepository = createAbstraction<ILoadFolderHierarchyRepository>(
    "LoadFolderHierarchyRepository"
);

export namespace LoadFolderHierarchyRepository {
    export type Interface = ILoadFolderHierarchyRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<void, RepositoryError>>;
}

// Gateway

export interface ILoadFolderHierarchyGateway {
    execute: (type: string, id: string) => Promise<LoadFolderHierarchyGatewayResponse>;
}

export const LoadFolderHierarchyGateway = createAbstraction<ILoadFolderHierarchyGateway>(
    "LoadFolderHierarchyGateway"
);

export namespace LoadFolderHierarchyGateway {
    export type Interface = ILoadFolderHierarchyGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<LoadFolderHierarchyGatewayResponse>;
}
