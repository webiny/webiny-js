import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { CmsModel } from "@webiny/app-headless-cms-common/types/index.js";
import type { FileModelNotFoundError } from "~/domain/fileModel/errors.js";

export interface IFileModelProvider {
    /** Rejects with the repository's error when the file model can't be loaded. */
    getModel(): Promise<CmsModel>;
}

export const FileModelProvider = createAbstraction<IFileModelProvider>("FileModelProvider");

export namespace FileModelProvider {
    export type Interface = IFileModelProvider;
}

export interface IGetFileModelRepositoryErrors {
    notFound: FileModelNotFoundError;
    domain: DomainError;
}

type RepositoryError = IGetFileModelRepositoryErrors[keyof IGetFileModelRepositoryErrors];

export interface IGetFileModelRepository {
    /** Loads the file model once; later calls return the cached model. */
    load(): Promise<Result<CmsModel, RepositoryError>>;
    getModel(): CmsModel | undefined;
    hasModel(): boolean;
}

export const GetFileModelRepository =
    createAbstraction<IGetFileModelRepository>("GetFileModelRepository");

export namespace GetFileModelRepository {
    export type Interface = IGetFileModelRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<CmsModel, RepositoryError>>;
}

export interface IGetFileModelGateway {
    /** Resolves to `null` when the API returns no model and no error. */
    execute(): Promise<CmsModel | null>;
}

export const GetFileModelGateway = createAbstraction<IGetFileModelGateway>("GetFileModelGateway");

export namespace GetFileModelGateway {
    export type Interface = IGetFileModelGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<CmsModel | null>;
}
