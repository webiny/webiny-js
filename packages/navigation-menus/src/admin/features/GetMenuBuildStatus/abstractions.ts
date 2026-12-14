import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/admin/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/admin/domain/errors.js";
import type { MenuBuildStatus } from "~/admin/domain/MenuBuildStatus.js";

export interface IGetMenuBuildStatusGateway {
    execute(menuId: string): Promise<MenuBuildStatus | null>;
}

export const GetMenuBuildStatusGateway = createAbstraction<IGetMenuBuildStatusGateway>(
    "NavigationMenus/GetMenuBuildStatusGateway"
);

export namespace GetMenuBuildStatusGateway {
    export type Interface = IGetMenuBuildStatusGateway;
    export type Params = string;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<MenuBuildStatus | null>;
}

export interface IGetMenuBuildStatusRepositoryErrors {
    notFound: NavigationMenuNotFoundError;
    notAuthorized: NavigationMenuNotAuthorizedError;
    persistence: NavigationMenuPersistenceError;
    domain: DomainError;
}

type RepositoryError =
    IGetMenuBuildStatusRepositoryErrors[keyof IGetMenuBuildStatusRepositoryErrors];

export interface IGetMenuBuildStatusRepository {
    execute(menuId: string): Promise<Result<MenuBuildStatus, RepositoryError>>;
}

export const GetMenuBuildStatusRepository = createAbstraction<IGetMenuBuildStatusRepository>(
    "NavigationMenus/GetMenuBuildStatusRepository"
);

export namespace GetMenuBuildStatusRepository {
    export type Interface = IGetMenuBuildStatusRepository;
    export type Params = string;
    export type Error = RepositoryError;
    export type Return = Promise<Result<MenuBuildStatus, RepositoryError>>;
}

export interface IGetMenuBuildStatusErrors {
    notFound: NavigationMenuNotFoundError;
    notAuthorized: NavigationMenuNotAuthorizedError;
    persistence: NavigationMenuPersistenceError;
    domain: DomainError;
}

type UseCaseError = IGetMenuBuildStatusErrors[keyof IGetMenuBuildStatusErrors];

export interface IGetMenuBuildStatusUseCase {
    execute(menuId: string): Promise<Result<MenuBuildStatus, UseCaseError>>;
}

export const GetMenuBuildStatusUseCase = createAbstraction<IGetMenuBuildStatusUseCase>(
    "NavigationMenus/GetMenuBuildStatusUseCase"
);

export namespace GetMenuBuildStatusUseCase {
    export type Interface = IGetMenuBuildStatusUseCase;
    export type Params = string;
    export type Error = UseCaseError;
    export type Return = Promise<Result<MenuBuildStatus, UseCaseError>>;
}
