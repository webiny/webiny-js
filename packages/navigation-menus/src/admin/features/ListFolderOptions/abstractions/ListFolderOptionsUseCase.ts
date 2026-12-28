import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { FolderOption } from "~/admin/domain/FolderOption.js";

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
