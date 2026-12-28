import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/admin/domain/errors.js";
import type { MenuSettingsContext } from "~/admin/domain/settings/MenuSettingsContext.js";

export interface ILoadMenuSettingsRepositoryErrors {
    notFound: NavigationMenuNotFoundError;
    notAuthorized: NavigationMenuNotAuthorizedError;
    domain: DomainError;
}

type RepositoryError = ILoadMenuSettingsRepositoryErrors[keyof ILoadMenuSettingsRepositoryErrors];

export interface ILoadMenuSettingsRepository {
    execute(menuId: string): Promise<Result<MenuSettingsContext, RepositoryError>>;
}

export const LoadMenuSettingsRepository = createAbstraction<ILoadMenuSettingsRepository>(
    "NavigationMenus/LoadMenuSettingsRepository"
);

export namespace LoadMenuSettingsRepository {
    export type Interface = ILoadMenuSettingsRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<MenuSettingsContext, RepositoryError>>;
}
