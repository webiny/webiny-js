import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type {
    NavigationMenuNotAuthorizedError,
    NavigationMenuNotFoundError,
    NavigationMenuPersistenceError,
    NavigationMenuStaleError,
    NavigationMenuValidationError
} from "~/admin/domain/errors.js";
import type { MenuEditToken, MenuWriteResult } from "~/admin/domain/MenuDetails.js";

// Gateway

export interface IUnpublishMenuGateway {
    execute(menuId: string, token: MenuEditToken): Promise<MenuWriteResult>;
}

export const UnpublishMenuGateway = createAbstraction<IUnpublishMenuGateway>(
    "NavigationMenus/UnpublishMenuGateway"
);

export namespace UnpublishMenuGateway {
    export type Interface = IUnpublishMenuGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<MenuWriteResult>;
}

// Repository

export interface IUnpublishMenuRepositoryErrors {
    notFound: NavigationMenuNotFoundError;
    notAuthorized: NavigationMenuNotAuthorizedError;
    stale: NavigationMenuStaleError;
    validation: NavigationMenuValidationError;
    persistence: NavigationMenuPersistenceError;
    domain: DomainError;
}

type RepositoryError = IUnpublishMenuRepositoryErrors[keyof IUnpublishMenuRepositoryErrors];

export interface IUnpublishMenuRepository {
    execute(
        menuId: string,
        token: MenuEditToken
    ): Promise<Result<MenuWriteResult, RepositoryError>>;
}

export const UnpublishMenuRepository = createAbstraction<IUnpublishMenuRepository>(
    "NavigationMenus/UnpublishMenuRepository"
);

export namespace UnpublishMenuRepository {
    export type Interface = IUnpublishMenuRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<MenuWriteResult, RepositoryError>>;
}

// Use Case

export interface IUnpublishMenuErrors {
    notFound: NavigationMenuNotFoundError;
    notAuthorized: NavigationMenuNotAuthorizedError;
    stale: NavigationMenuStaleError;
    validation: NavigationMenuValidationError;
    persistence: NavigationMenuPersistenceError;
    domain: DomainError;
}

type UseCaseError = IUnpublishMenuErrors[keyof IUnpublishMenuErrors];

export interface IUnpublishMenuUseCase {
    execute(menuId: string, token: MenuEditToken): Promise<Result<MenuWriteResult, UseCaseError>>;
}

export const UnpublishMenuUseCase = createAbstraction<IUnpublishMenuUseCase>(
    "NavigationMenus/UnpublishMenuUseCase"
);

export namespace UnpublishMenuUseCase {
    export type Interface = IUnpublishMenuUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<MenuWriteResult, UseCaseError>>;
}
