import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { FolderModelDto } from "./FolderModelDto.js";

// Repository

export interface IGetFolderModelRepositoryErrors {
    domain: DomainError;
}

type RepositoryError = IGetFolderModelRepositoryErrors[keyof IGetFolderModelRepositoryErrors];

export interface IGetFolderModelRepository {
    load: () => Promise<Result<void, RepositoryError>>;
    // Reads the loaded model; `undefined` until `load()` succeeds.
    getModel: () => FolderModelDto | undefined;
    hasModel: () => boolean;
}

export const GetFolderModelRepository = createAbstraction<IGetFolderModelRepository>(
    "GetFolderModelRepository"
);

export namespace GetFolderModelRepository {
    export type Interface = IGetFolderModelRepository;
    export type Error = RepositoryError;
}

// Gateway

export interface IGetFolderModelGateway {
    execute: () => Promise<FolderModelDto>;
}

export const GetFolderModelGateway =
    createAbstraction<IGetFolderModelGateway>("GetFolderModelGateway");

export namespace GetFolderModelGateway {
    export type Interface = IGetFolderModelGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<FolderModelDto>;
}
