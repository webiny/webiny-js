import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";
import type { NavigationSettingsState } from "~/admin/domain/settings/NavigationSettingsState.js";

// Gateway

export interface ILoadNavigationSettingsGateway {
    execute(): Promise<NavigationSettingsState>;
}

export const LoadNavigationSettingsGateway = createAbstraction<ILoadNavigationSettingsGateway>(
    "NavigationMenus/LoadNavigationSettingsGateway"
);

export namespace LoadNavigationSettingsGateway {
    export type Interface = ILoadNavigationSettingsGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<NavigationSettingsState>;
}

// Repository

export interface ILoadNavigationSettingsRepositoryErrors {
    notAuthorized: NavigationMenuNotAuthorizedError;
    domain: DomainError;
}

type RepositoryError =
    ILoadNavigationSettingsRepositoryErrors[keyof ILoadNavigationSettingsRepositoryErrors];

export interface ILoadNavigationSettingsRepository {
    execute(): Promise<Result<NavigationSettingsState, RepositoryError>>;
}

export const LoadNavigationSettingsRepository =
    createAbstraction<ILoadNavigationSettingsRepository>(
        "NavigationMenus/LoadNavigationSettingsRepository"
    );

export namespace LoadNavigationSettingsRepository {
    export type Interface = ILoadNavigationSettingsRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<NavigationSettingsState, RepositoryError>>;
}

// Use Case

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
