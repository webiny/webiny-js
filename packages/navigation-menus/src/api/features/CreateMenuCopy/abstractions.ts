import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { NavigationMenuWriteResult } from "~/api/domain/MenuEditToken.js";
import type { NavigationMenuSyncMode } from "~/api/domain/NavigationMenuSettingsRecord.js";
import type { NavigationMenuDuplicatingError } from "~/api/domain/errors.js";
import type { NavigationMenuLanguageTakenError } from "~/api/domain/errors.js";
import type { NavigationMenuNotAuthorizedError } from "~/api/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/api/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";
import type { NavigationMenuValidationError } from "~/api/domain/errors.js";

export interface CreateMenuCopyInput {
    menuId: string;
    language: string;
    syncMode?: NavigationMenuSyncMode;
}

type ICreateMenuCopyError =
    | NavigationMenuNotAuthorizedError
    | NavigationMenuValidationError
    | NavigationMenuNotFoundError
    | NavigationMenuLanguageTakenError
    | NavigationMenuDuplicatingError
    | NavigationMenuPersistenceError;

export interface ICreateMenuCopyUseCase {
    execute(
        input: CreateMenuCopyInput
    ): Promise<Result<NavigationMenuWriteResult, ICreateMenuCopyError>>;
}

export const CreateMenuCopyUseCase = createAbstraction<ICreateMenuCopyUseCase>(
    "NavigationMenus/CreateMenuCopyUseCase"
);

export namespace CreateMenuCopyUseCase {
    export type Interface = ICreateMenuCopyUseCase;
    export type Input = CreateMenuCopyInput;
    export type Error = ICreateMenuCopyError;
}
