import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { NavigationMenuNotACopyError } from "~/admin/domain/errors.js";
import type { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/admin/domain/errors.js";
import type { MenuSourceChange } from "~/admin/domain/MenuSourceChange.js";

export interface IGetMenuSourceChangesErrors {
    notAuthorized: NavigationMenuNotAuthorizedError;
    notFound: NavigationMenuNotFoundError;
    notACopy: NavigationMenuNotACopyError;
    domain: DomainError;
}

type UseCaseError = IGetMenuSourceChangesErrors[keyof IGetMenuSourceChangesErrors];

export interface IGetMenuSourceChangesUseCase {
    execute(menuId: string): Promise<Result<MenuSourceChange[], UseCaseError>>;
}

export const GetMenuSourceChangesUseCase = createAbstraction<IGetMenuSourceChangesUseCase>(
    "NavigationMenus/GetMenuSourceChangesUseCase"
);

export namespace GetMenuSourceChangesUseCase {
    export type Interface = IGetMenuSourceChangesUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<MenuSourceChange[], UseCaseError>>;
}
