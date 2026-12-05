import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { CmsModelField } from "@webiny/app-headless-cms-common/types/index.js";

// Use Case

export interface IGetFolderExtensionsFieldsErrors {
    gateway: GatewayError;
}

type UseCaseError = IGetFolderExtensionsFieldsErrors[keyof IGetFolderExtensionsFieldsErrors];

export interface IGetFolderExtensionsFieldsUseCase {
    execute(): Promise<Result<CmsModelField[], UseCaseError>>;
}

export const GetFolderExtensionsFieldsUseCase =
    createAbstraction<IGetFolderExtensionsFieldsUseCase>("GetFolderExtensionsFieldsUseCase");

export namespace GetFolderExtensionsFieldsUseCase {
    export type Interface = IGetFolderExtensionsFieldsUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<CmsModelField[], UseCaseError>>;
}

// Field Filter

export interface IFolderExtensionsFieldFilter {
    filter: (fields: CmsModelField[]) => CmsModelField[];
}

export const FolderExtensionsFieldFilter = createAbstraction<IFolderExtensionsFieldFilter>(
    "FolderExtensionsFieldFilter"
);

export namespace FolderExtensionsFieldFilter {
    export type Interface = IFolderExtensionsFieldFilter;
}
