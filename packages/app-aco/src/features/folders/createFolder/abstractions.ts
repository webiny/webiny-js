import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { Folder } from "~/domain/folder/Folder.js";
import type { FolderPermission } from "~/types.js";
import type { FolderDto } from "~/domain/folder/FolderDto.js";
import type { FolderValidationError } from "~/domain/folder/errors.js";
import type { FolderNotAuthorizedError } from "~/domain/folder/errors.js";
import type { FolderPersistenceError } from "~/domain/folder/errors.js";

// Use Case

export interface CreateFolderParams {
    title: string;
    slug: string;
    type: string;
    parentId: string | null;
    permissions: FolderPermission[];
    extensions?: Record<string, any>;
}

export interface ICreateFolderErrors {
    validation: FolderValidationError;
    notAuthorized: FolderNotAuthorizedError;
    persistence: FolderPersistenceError;
    domain: DomainError;
}

type UseCaseError = ICreateFolderErrors[keyof ICreateFolderErrors];

export interface ICreateFolderUseCase {
    execute: (params: CreateFolderParams) => Promise<Result<Folder, UseCaseError>>;
}

export const CreateFolderUseCase = createAbstraction<ICreateFolderUseCase>("CreateFolderUseCase");

export namespace CreateFolderUseCase {
    export type Interface = ICreateFolderUseCase;
    export type Params = CreateFolderParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<Folder, UseCaseError>>;
}

// Repository

export interface ICreateFolderRepositoryErrors {
    validation: FolderValidationError;
    notAuthorized: FolderNotAuthorizedError;
    persistence: FolderPersistenceError;
    domain: DomainError;
}

type RepositoryError = ICreateFolderRepositoryErrors[keyof ICreateFolderRepositoryErrors];

export interface ICreateFolderRepository {
    execute: (folder: Folder) => Promise<Result<Folder, RepositoryError>>;
}

export const CreateFolderRepository =
    createAbstraction<ICreateFolderRepository>("CreateFolderRepository");

export namespace CreateFolderRepository {
    export type Interface = ICreateFolderRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<Folder, RepositoryError>>;
}

// Gateway

export interface ICreateFolderGateway {
    execute: (folderDto: FolderGatewayDto) => Promise<FolderDto>;
}

export const CreateFolderGateway = createAbstraction<ICreateFolderGateway>("CreateFolderGateway");

export namespace CreateFolderGateway {
    export type Interface = ICreateFolderGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<FolderDto>;
}

export interface FolderGatewayDto {
    title: string;
    slug: string;
    permissions: FolderPermission[];
    type: string;
    parentId: string | null;
    extensions: Record<string, any>;
}
