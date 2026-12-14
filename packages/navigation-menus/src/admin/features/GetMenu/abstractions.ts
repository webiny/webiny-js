import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/admin/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/admin/domain/errors.js";
import type { MenuDetails } from "~/admin/domain/MenuDetails.js";

export interface IGetMenuGateway {
    execute(menuId: string, revision: string): Promise<MenuDetails | null>;
}

export const GetMenuGateway = createAbstraction<IGetMenuGateway>("NavigationMenus/GetMenuGateway");

export namespace GetMenuGateway {
    export type Interface = IGetMenuGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<MenuDetails | null>;
}

export interface IGetMenuRepositoryErrors {
    notFound: NavigationMenuNotFoundError;
    notAuthorized: NavigationMenuNotAuthorizedError;
    persistence: NavigationMenuPersistenceError;
    domain: DomainError;
}

type RepositoryError = IGetMenuRepositoryErrors[keyof IGetMenuRepositoryErrors];

export interface IGetMenuRepository {
    execute(menuId: string, revision: string): Promise<Result<MenuDetails, RepositoryError>>;
}

export const GetMenuRepository = createAbstraction<IGetMenuRepository>(
    "NavigationMenus/GetMenuRepository"
);

export namespace GetMenuRepository {
    export type Interface = IGetMenuRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<MenuDetails, RepositoryError>>;
}

export interface IGetMenuErrors {
    notFound: NavigationMenuNotFoundError;
    notAuthorized: NavigationMenuNotAuthorizedError;
    persistence: NavigationMenuPersistenceError;
    domain: DomainError;
}

type UseCaseError = IGetMenuErrors[keyof IGetMenuErrors];

export interface IGetMenuUseCase {
    execute(menuId: string, revision: string): Promise<Result<MenuDetails, UseCaseError>>;
}

export const GetMenuUseCase = createAbstraction<IGetMenuUseCase>("NavigationMenus/GetMenuUseCase");

export namespace GetMenuUseCase {
    export type Interface = IGetMenuUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<MenuDetails, UseCaseError>>;
}
