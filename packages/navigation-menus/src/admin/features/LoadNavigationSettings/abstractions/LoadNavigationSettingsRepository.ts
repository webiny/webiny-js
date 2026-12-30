import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";
import type { NavigationSettingsState } from "~/admin/domain/settings/NavigationSettingsState.js";

export interface ILoadNavigationSettingsRepositoryErrors {
    notAuthorized: NavigationMenuNotAuthorizedError;
    domain: DomainError;
}

type RepositoryError =
    ILoadNavigationSettingsRepositoryErrors[keyof ILoadNavigationSettingsRepositoryErrors];

export interface ILoadNavigationSettingsRepository {
    execute(): Promise<Result<NavigationSettingsState, RepositoryError>>;
}

export const LoadNavigationSettingsRepository =
    createAbstraction<ILoadNavigationSettingsRepository>(
        "NavigationMenus/LoadNavigationSettingsRepository"
    );

export namespace LoadNavigationSettingsRepository {
    export type Interface = ILoadNavigationSettingsRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<NavigationSettingsState, RepositoryError>>;
}
