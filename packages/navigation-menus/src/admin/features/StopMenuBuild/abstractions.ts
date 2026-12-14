import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/admin/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/admin/domain/errors.js";

export interface IStopMenuBuildGateway {
    execute(menuId: string): Promise<boolean>;
}

export const StopMenuBuildGateway = createAbstraction<IStopMenuBuildGateway>(
    "NavigationMenus/StopMenuBuildGateway"
);

export namespace StopMenuBuildGateway {
    export type Interface = IStopMenuBuildGateway;
    export type Params = string;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<boolean>;
}

export interface IStopMenuBuildRepositoryErrors {
    notFound: NavigationMenuNotFoundError;
    notAuthorized: NavigationMenuNotAuthorizedError;
    persistence: NavigationMenuPersistenceError;
    domain: DomainError;
}

type RepositoryError = IStopMenuBuildRepositoryErrors[keyof IStopMenuBuildRepositoryErrors];

export interface IStopMenuBuildRepository {
    execute(menuId: string): Promise<Result<boolean, RepositoryError>>;
}

export const StopMenuBuildRepository = createAbstraction<IStopMenuBuildRepository>(
    "NavigationMenus/StopMenuBuildRepository"
);

export namespace StopMenuBuildRepository {
    export type Interface = IStopMenuBuildRepository;
    export type Params = string;
    export type Error = RepositoryError;
    export type Return = Promise<Result<boolean, RepositoryError>>;
}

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
