import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/admin/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/admin/domain/errors.js";
import type { MenuCopiesData } from "~/admin/domain/MenuCopyItem.js";

export interface IGetMenuCopiesGateway {
    execute(menuId: string): Promise<MenuCopiesData | null>;
}

export const GetMenuCopiesGateway = createAbstraction<IGetMenuCopiesGateway>(
    "NavigationMenus/GetMenuCopiesGateway"
);

export namespace GetMenuCopiesGateway {
    export type Interface = IGetMenuCopiesGateway;
    export type Params = string;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<MenuCopiesData | null>;
}

export interface IGetMenuCopiesRepositoryErrors {
    notFound: NavigationMenuNotFoundError;
    notAuthorized: NavigationMenuNotAuthorizedError;
    persistence: NavigationMenuPersistenceError;
    domain: DomainError;
}

type RepositoryError = IGetMenuCopiesRepositoryErrors[keyof IGetMenuCopiesRepositoryErrors];

export interface IGetMenuCopiesRepository {
    execute(menuId: string): Promise<Result<MenuCopiesData, RepositoryError>>;
}

export const GetMenuCopiesRepository = createAbstraction<IGetMenuCopiesRepository>(
    "NavigationMenus/GetMenuCopiesRepository"
);

export namespace GetMenuCopiesRepository {
    export type Interface = IGetMenuCopiesRepository;
    export type Params = string;
    export type Error = RepositoryError;
    export type Return = Promise<Result<MenuCopiesData, RepositoryError>>;
}

export interface IGetMenuCopiesErrors {
    notFound: NavigationMenuNotFoundError;
    notAuthorized: NavigationMenuNotAuthorizedError;
    persistence: NavigationMenuPersistenceError;
    domain: DomainError;
}

type UseCaseError = IGetMenuCopiesErrors[keyof IGetMenuCopiesErrors];

export interface IGetMenuCopiesUseCase {
    execute(menuId: string): Promise<Result<MenuCopiesData, UseCaseError>>;
}

export const GetMenuCopiesUseCase = createAbstraction<IGetMenuCopiesUseCase>(
    "NavigationMenus/GetMenuCopiesUseCase"
);

export namespace GetMenuCopiesUseCase {
    export type Interface = IGetMenuCopiesUseCase;
    export type Params = string;
    export type Error = UseCaseError;
    export type Return = Promise<Result<MenuCopiesData, UseCaseError>>;
}
