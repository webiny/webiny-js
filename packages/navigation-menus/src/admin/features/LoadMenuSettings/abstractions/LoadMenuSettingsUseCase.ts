import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/admin/domain/errors.js";
import type { MenuSettingsContext } from "~/admin/domain/settings/MenuSettingsContext.js";

export interface ILoadMenuSettingsErrors {
    notFound: NavigationMenuNotFoundError;
    notAuthorized: NavigationMenuNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = ILoadMenuSettingsErrors[keyof ILoadMenuSettingsErrors];

export interface ILoadMenuSettingsUseCase {
    execute(menuId: string): Promise<Result<MenuSettingsContext, UseCaseError>>;
}

export const LoadMenuSettingsUseCase = createAbstraction<ILoadMenuSettingsUseCase>(
    "NavigationMenus/LoadMenuSettingsUseCase"
);

export namespace LoadMenuSettingsUseCase {
    export type Interface = ILoadMenuSettingsUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<MenuSettingsContext, UseCaseError>>;
}
