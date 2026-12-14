import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { NavigationMenuNotACopyError } from "~/admin/domain/errors.js";
import type { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/admin/domain/errors.js";
import type { MenuSourceChange } from "~/admin/domain/MenuSourceChange.js";

export interface IGetMenuSourceChangesGateway {
    execute(menuId: string): Promise<MenuSourceChange[]>;
}

export const GetMenuSourceChangesGateway = createAbstraction<IGetMenuSourceChangesGateway>(
    "NavigationMenus/GetMenuSourceChangesGateway"
);

export namespace GetMenuSourceChangesGateway {
    export type Interface = IGetMenuSourceChangesGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<MenuSourceChange[]>;
}

export interface IGetMenuSourceChangesRepositoryErrors {
    notAuthorized: NavigationMenuNotAuthorizedError;
    notFound: NavigationMenuNotFoundError;
    notACopy: NavigationMenuNotACopyError;
    domain: DomainError;
}

type RepositoryError =
    IGetMenuSourceChangesRepositoryErrors[keyof IGetMenuSourceChangesRepositoryErrors];

export interface IGetMenuSourceChangesRepository {
    execute(menuId: string): Promise<Result<MenuSourceChange[], RepositoryError>>;
}

export const GetMenuSourceChangesRepository = createAbstraction<IGetMenuSourceChangesRepository>(
    "NavigationMenus/GetMenuSourceChangesRepository"
);

export namespace GetMenuSourceChangesRepository {
    export type Interface = IGetMenuSourceChangesRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<MenuSourceChange[], RepositoryError>>;
}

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
