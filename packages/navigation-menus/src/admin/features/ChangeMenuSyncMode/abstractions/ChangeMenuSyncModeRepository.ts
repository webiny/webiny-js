import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { NavigationMenuNotACopyError } from "~/admin/domain/errors.js";
import type { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/admin/domain/errors.js";
import type { NavigationMenuValidationError } from "~/admin/domain/errors.js";
import type { MenuRecordData } from "~/admin/domain/MenuDetails.js";
import type { SyncMode } from "~/admin/domain/SyncMode.js";

export interface IChangeMenuSyncModeRepositoryErrors {
    notAuthorized: NavigationMenuNotAuthorizedError;
    notFound: NavigationMenuNotFoundError;
    notACopy: NavigationMenuNotACopyError;
    validation: NavigationMenuValidationError;
    domain: DomainError;
}

type RepositoryError =
    IChangeMenuSyncModeRepositoryErrors[keyof IChangeMenuSyncModeRepositoryErrors];

export interface IChangeMenuSyncModeRepository {
    execute(menuId: string, syncMode: SyncMode): Promise<Result<MenuRecordData, RepositoryError>>;
}

export const ChangeMenuSyncModeRepository = createAbstraction<IChangeMenuSyncModeRepository>(
    "NavigationMenus/ChangeMenuSyncModeRepository"
);

export namespace ChangeMenuSyncModeRepository {
    export type Interface = IChangeMenuSyncModeRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<MenuRecordData, RepositoryError>>;
}
