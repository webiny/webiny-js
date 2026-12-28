import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { FolderOption } from "~/admin/domain/FolderOption.js";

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
