import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { DomainEvent } from "@webiny/api-core/features/eventPublisher/index.js";
import type { IEventHandler } from "@webiny/api-core/features/eventPublisher/index.js";
import type { Folder } from "~/folder/folder.types.js";
import { type FolderNotAuthorizedError } from "~/domain/folder/errors.js";
import { FolderNotEmptyError } from "~/domain/folder/errors.js";
import { type FolderNotFoundError } from "~/domain/folder/errors.js";
import { type FolderPersistenceError } from "~/domain/folder/errors.js";

/**
 * DeleteFolder repository interface
 */
export interface IDeleteFolderRepository {
    execute(folder: Folder): Promise<Result<void, RepositoryError>>;
}

export interface IDeleteFolderRepositoryErrors {
    notAuthorized: FolderNotAuthorizedError;
    persistence: FolderPersistenceError;
}

type RepositoryError = IDeleteFolderRepositoryErrors[keyof IDeleteFolderRepositoryErrors];

/** Persist folder deletion. */
export const DeleteFolderRepository =
    createAbstraction<IDeleteFolderRepository>("DeleteFolderRepository");

export namespace DeleteFolderRepository {
    export type Interface = IDeleteFolderRepository;
    export type Error = RepositoryError;
}

/**
 * DeleteFolder use case interface
 */
export interface IDeleteFolderUseCase {
    execute(id: string): Promise<Result<void, UseCaseError>>;
}

export interface IDeleteFolderUseCaseErrors {
    notAuthorized: FolderNotAuthorizedError;
    notFound: FolderNotFoundError;
    notEmpty: FolderNotEmptyError;
    persistence: FolderPersistenceError;
}

type UseCaseError = IDeleteFolderUseCaseErrors[keyof IDeleteFolderUseCaseErrors];

/** Delete a folder. */
export const DeleteFolderUseCase = createAbstraction<IDeleteFolderUseCase>("DeleteFolderUseCase");

export namespace DeleteFolderUseCase {
    export type Interface = IDeleteFolderUseCase;
    export type Error = UseCaseError;
}

// Event Payload Types
export interface FolderBeforeDeletePayload {
    folder: Folder;
}

export interface FolderAfterDeletePayload {
    folder: Folder;
}

// Event Handler Abstractions
/** Hook into folder lifecycle before a folder is deleted. */
export const FolderBeforeDeleteEventHandler = createAbstraction<
    IEventHandler<DomainEvent<FolderBeforeDeletePayload>>
>("FolderBeforeDeleteEventHandler");

export namespace FolderBeforeDeleteEventHandler {
    export type Interface = IEventHandler<DomainEvent<FolderBeforeDeletePayload>>;
    export type Event = DomainEvent<FolderBeforeDeletePayload>;
}

/** Hook into folder lifecycle after a folder is deleted. */
export const FolderAfterDeleteEventHandler = createAbstraction<
    IEventHandler<DomainEvent<FolderAfterDeletePayload>>
>("FolderAfterDeleteEventHandler");

export namespace FolderAfterDeleteEventHandler {
    export type Interface = IEventHandler<DomainEvent<FolderAfterDeletePayload>>;
    export type Event = DomainEvent<FolderAfterDeletePayload>;
}
