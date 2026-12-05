import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { Folder } from "~/domain/folder/Folder.js";
import type { FolderDto } from "~/domain/folder/FolderDto.js";
import type { FolderPermission } from "~/types.js";
import type { FolderNotFoundError } from "~/domain/folder/errors.js";
import type { FolderValidationError } from "~/domain/folder/errors.js";
import type { FolderNotAuthorizedError } from "~/domain/folder/errors.js";
import type { FolderCannotMoveToNewParentError } from "~/domain/folder/errors.js";
import type { FolderPersistenceError } from "~/domain/folder/errors.js";

export interface FolderGatewayDto {
    id: string;
    title: string;
    slug: string;
    permissions: FolderPermission[];
    parentId: string | null;
    extensions: Record<string, any>;
}

export interface UpdateFolderParams {
    id: string;
    title: string;
    slug: string;
    type: string;
    parentId: string | null;
    permissions: FolderPermission[];
    extensions?: Record<string, any>;
}

// Use Case

export interface IUpdateFolderErrors {
    notFound: FolderNotFoundError;
    validation: FolderValidationError;
    notAuthorized: FolderNotAuthorizedError;
    cannotMoveToNewParent: FolderCannotMoveToNewParentError;
    persistence: FolderPersistenceError;
    domain: DomainError;
}

type UseCaseError = IUpdateFolderErrors[keyof IUpdateFolderErrors];

export interface IUpdateFolderUseCase {
    execute: (params: UpdateFolderParams) => Promise<Result<Folder, UseCaseError>>;
}

export const UpdateFolderUseCase = createAbstraction<IUpdateFolderUseCase>("UpdateFolderUseCase");

export namespace UpdateFolderUseCase {
    export type Interface = IUpdateFolderUseCase;
    export type Params = UpdateFolderParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<Folder, UseCaseError>>;
}

// Repository

export interface IUpdateFolderRepositoryErrors {
    notFound: FolderNotFoundError;
    validation: FolderValidationError;
    notAuthorized: FolderNotAuthorizedError;
    cannotMoveToNewParent: FolderCannotMoveToNewParentError;
    persistence: FolderPersistenceError;
    domain: DomainError;
}

type RepositoryError = IUpdateFolderRepositoryErrors[keyof IUpdateFolderRepositoryErrors];

export interface IUpdateFolderRepository {
    execute: (folder: Folder) => Promise<Result<Folder, RepositoryError>>;
}

export const UpdateFolderRepository =
    createAbstraction<IUpdateFolderRepository>("UpdateFolderRepository");

export namespace UpdateFolderRepository {
    export type Interface = IUpdateFolderRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<Folder, RepositoryError>>;
}

// Gateway

export interface IUpdateFolderGateway {
    execute: (folder: FolderGatewayDto) => Promise<FolderDto>;
}

export const UpdateFolderGateway = createAbstraction<IUpdateFolderGateway>("UpdateFolderGateway");

export namespace UpdateFolderGateway {
    export type Interface = IUpdateFolderGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<FolderDto>;
}
