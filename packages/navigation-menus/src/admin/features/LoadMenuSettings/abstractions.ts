import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type {
    NavigationMenuNotAuthorizedError,
    NavigationMenuNotFoundError
} from "~/admin/domain/errors.js";
import type { MenuSettingsContext } from "~/admin/domain/settings/MenuSettingsContext.js";

// Gateway

export interface ILoadMenuSettingsGateway {
    execute(menuId: string): Promise<MenuSettingsContext>;
}

export const LoadMenuSettingsGateway = createAbstraction<ILoadMenuSettingsGateway>(
    "NavigationMenus/LoadMenuSettingsGateway"
);

export namespace LoadMenuSettingsGateway {
    export type Interface = ILoadMenuSettingsGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<MenuSettingsContext>;
}

// Repository

export interface ILoadMenuSettingsRepositoryErrors {
    notFound: NavigationMenuNotFoundError;
    notAuthorized: NavigationMenuNotAuthorizedError;
    domain: DomainError;
}

type RepositoryError = ILoadMenuSettingsRepositoryErrors[keyof ILoadMenuSettingsRepositoryErrors];

export interface ILoadMenuSettingsRepository {
    execute(menuId: string): Promise<Result<MenuSettingsContext, RepositoryError>>;
}

export const LoadMenuSettingsRepository = createAbstraction<ILoadMenuSettingsRepository>(
    "NavigationMenus/LoadMenuSettingsRepository"
);

export namespace LoadMenuSettingsRepository {
    export type Interface = ILoadMenuSettingsRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<MenuSettingsContext, RepositoryError>>;
}

// Use Case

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
