import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";
import type { NavigationSettingsState } from "~/admin/domain/settings/NavigationSettingsState.js";

export interface ILoadNavigationSettingsErrors {
    notAuthorized: NavigationMenuNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = ILoadNavigationSettingsErrors[keyof ILoadNavigationSettingsErrors];

export interface ILoadNavigationSettingsUseCase {
    execute(): Promise<Result<NavigationSettingsState, UseCaseError>>;
}

export const LoadNavigationSettingsUseCase = createAbstraction<ILoadNavigationSettingsUseCase>(
    "NavigationMenus/LoadNavigationSettingsUseCase"
);

export namespace LoadNavigationSettingsUseCase {
    export type Interface = ILoadNavigationSettingsUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<NavigationSettingsState, UseCaseError>>;
}
