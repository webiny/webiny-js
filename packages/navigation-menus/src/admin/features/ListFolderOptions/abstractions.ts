import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { FolderDto } from "~/admin/domain/FolderDto.js";
import type { FolderOption } from "~/admin/domain/FolderOption.js";

// Gateway

export interface IListFolderOptionsGateway {
    execute(type: string): Promise<FolderDto[]>;
}

export const ListFolderOptionsGateway = createAbstraction<IListFolderOptionsGateway>(
    "NavigationMenus/ListFolderOptionsGateway"
);

export namespace ListFolderOptionsGateway {
    export type Interface = IListFolderOptionsGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<FolderDto[]>;
}

// Repository

export interface IListFolderOptionsRepositoryErrors {
    domain: DomainError;
}

type RepositoryError = IListFolderOptionsRepositoryErrors[keyof IListFolderOptionsRepositoryErrors];

export interface IListFolderOptionsRepository {
    execute(type: string): Promise<Result<FolderOption[], RepositoryError>>;
}

export const ListFolderOptionsRepository = createAbstraction<IListFolderOptionsRepository>(
    "NavigationMenus/ListFolderOptionsRepository"
);

export namespace ListFolderOptionsRepository {
    export type Interface = IListFolderOptionsRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<FolderOption[], RepositoryError>>;
}

// Use Case

export interface IListFolderOptionsErrors {
    domain: DomainError;
}

type UseCaseError = IListFolderOptionsErrors[keyof IListFolderOptionsErrors];

export interface IListFolderOptionsUseCase {
    execute(type: string): Promise<Result<FolderOption[], UseCaseError>>;
}

export const ListFolderOptionsUseCase = createAbstraction<IListFolderOptionsUseCase>(
    "NavigationMenus/ListFolderOptionsUseCase"
);

export namespace ListFolderOptionsUseCase {
    export type Interface = IListFolderOptionsUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<FolderOption[], UseCaseError>>;
}
