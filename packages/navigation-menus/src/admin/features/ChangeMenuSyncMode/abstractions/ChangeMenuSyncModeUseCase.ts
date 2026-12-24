import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { NavigationMenuNotACopyError } from "~/admin/domain/errors.js";
import type { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/admin/domain/errors.js";
import type { NavigationMenuValidationError } from "~/admin/domain/errors.js";
import type { MenuRecordData } from "~/admin/domain/MenuDetails.js";
import type { SyncMode } from "~/admin/domain/SyncMode.js";

export interface IChangeMenuSyncModeErrors {
    notAuthorized: NavigationMenuNotAuthorizedError;
    notFound: NavigationMenuNotFoundError;
    notACopy: NavigationMenuNotACopyError;
    validation: NavigationMenuValidationError;
    domain: DomainError;
}

type UseCaseError = IChangeMenuSyncModeErrors[keyof IChangeMenuSyncModeErrors];

export interface IChangeMenuSyncModeUseCase {
    execute(menuId: string, syncMode: SyncMode): Promise<Result<MenuRecordData, UseCaseError>>;
}

export const ChangeMenuSyncModeUseCase = createAbstraction<IChangeMenuSyncModeUseCase>(
    "NavigationMenus/ChangeMenuSyncModeUseCase"
);

export namespace ChangeMenuSyncModeUseCase {
    export type Interface = IChangeMenuSyncModeUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<MenuRecordData, UseCaseError>>;
}
