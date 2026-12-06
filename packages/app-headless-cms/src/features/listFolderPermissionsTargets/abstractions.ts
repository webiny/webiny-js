import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { FolderLevelPermissionsTarget } from "@webiny/app-aco";

// Gateway

export interface IListFolderPermissionsTargetsGateway {
    execute(): Promise<FolderLevelPermissionsTarget[]>;
}

export const ListFolderPermissionsTargetsGateway =
    createAbstraction<IListFolderPermissionsTargetsGateway>("ListFolderPermissionsTargetsGateway");

export namespace ListFolderPermissionsTargetsGateway {
    export type Interface = IListFolderPermissionsTargetsGateway;
    // Thrown, never returned: the use case turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<FolderLevelPermissionsTarget[]>;
}

// UseCase

export interface IListFolderPermissionsTargetsErrors {
    domain: DomainError;
}

type UseCaseError = IListFolderPermissionsTargetsErrors[keyof IListFolderPermissionsTargetsErrors];

export interface IListFolderPermissionsTargetsUseCase {
    execute(): Promise<Result<FolderLevelPermissionsTarget[], UseCaseError>>;
}

export const ListFolderPermissionsTargetsUseCase =
    createAbstraction<IListFolderPermissionsTargetsUseCase>("ListFolderPermissionsTargetsUseCase");

export namespace ListFolderPermissionsTargetsUseCase {
    export type Interface = IListFolderPermissionsTargetsUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<FolderLevelPermissionsTarget[], UseCaseError>>;
}
