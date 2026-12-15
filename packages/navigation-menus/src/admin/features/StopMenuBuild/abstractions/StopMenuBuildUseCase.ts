import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/admin/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/admin/domain/errors.js";

export interface IStopMenuBuildErrors {
    notFound: NavigationMenuNotFoundError;
    notAuthorized: NavigationMenuNotAuthorizedError;
    persistence: NavigationMenuPersistenceError;
    domain: DomainError;
}

type UseCaseError = IStopMenuBuildErrors[keyof IStopMenuBuildErrors];

export interface IStopMenuBuildUseCase {
    execute(menuId: string): Promise<Result<boolean, UseCaseError>>;
}

export const StopMenuBuildUseCase = createAbstraction<IStopMenuBuildUseCase>(
    "NavigationMenus/StopMenuBuildUseCase"
);

export namespace StopMenuBuildUseCase {
    export type Interface = IStopMenuBuildUseCase;
    export type Params = string;
    export type Error = UseCaseError;
    export type Return = Promise<Result<boolean, UseCaseError>>;
}
