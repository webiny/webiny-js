import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { CreatedBy } from "~/domain/file/types.js";
import type { File } from "~/domain/file/types.js";
import type { FileInput } from "~/domain/file/types.js";
import { type FilePersistenceError } from "~/domain/file/errors.js";
import { type InvalidFileSizeError } from "~/domain/file/errors.js";
import { type FileAlreadyExistsError } from "~/domain/file/errors.js";
import { type InvalidFileKeyError } from "~/domain/file/errors.js";
import { FileNotAuthorizedError } from "~/domain/file/errors.js";

export interface CreateFileInput {
    id?: string;
    key: string;
    size: number;
    type: string;
    name: string;
    metadata?: Record<string, any>;
    extensions?: Record<string, any>;
    tags?: string[];
    description?: string;
    location?: { folderId: string };
    // System attributes
    createdOn?: string;
    createdBy?: CreatedBy;
    modifiedOn?: string;
    modifiedBy?: CreatedBy;
    savedOn?: string;
    savedBy?: CreatedBy;
}

/**
 * CreateFile repository interface
 */
export interface ICreateFileRepository {
    execute(data: FileInput): Promise<Result<File, RepositoryError>>;
}

export interface ICreateFileRepositoryErrors {
    notAuthorized: FileNotAuthorizedError;
    persistence: FilePersistenceError;
    alreadyExists: FileAlreadyExistsError;
}

type RepositoryError = ICreateFileRepositoryErrors[keyof ICreateFileRepositoryErrors];

/** Persist a newly created file. */
export const CreateFileRepository =
    createAbstraction<ICreateFileRepository>("CreateFileRepository");

export namespace CreateFileRepository {
    export type Interface = ICreateFileRepository;
    export type Error = RepositoryError;
}

/**
 * CreateFile use case interface
 */
export interface ICreateFileUseCase {
    execute(
        input: CreateFileInput,
        meta?: Record<string, any>
    ): Promise<Result<File, UseCaseError>>;
}

export interface ICreateFileUseCaseErrors {
    notAuthorized: FileNotAuthorizedError;
    persistence: FilePersistenceError;
    invalidSize: InvalidFileSizeError;
    invalidKey: InvalidFileKeyError;
    alreadyExists: FileAlreadyExistsError;
}

type UseCaseError = ICreateFileUseCaseErrors[keyof ICreateFileUseCaseErrors];

/** Upload and create a new file. */
export const CreateFileUseCase = createAbstraction<ICreateFileUseCase>("CreateFileUseCase");

export namespace CreateFileUseCase {
    export type Interface = ICreateFileUseCase;
    export type Error = UseCaseError;
}
