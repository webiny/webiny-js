import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/admin/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/admin/domain/errors.js";

export interface IRebuildMenuGateway {
    execute(menuId: string): Promise<boolean>;
}

export const RebuildMenuGateway = createAbstraction<IRebuildMenuGateway>(
    "NavigationMenus/RebuildMenuGateway"
);

export namespace RebuildMenuGateway {
    export type Interface = IRebuildMenuGateway;
    export type Params = string;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<boolean>;
}

export interface IRebuildMenuRepositoryErrors {
    notFound: NavigationMenuNotFoundError;
    notAuthorized: NavigationMenuNotAuthorizedError;
    persistence: NavigationMenuPersistenceError;
    domain: DomainError;
}

type RepositoryError = IRebuildMenuRepositoryErrors[keyof IRebuildMenuRepositoryErrors];

export interface IRebuildMenuRepository {
    execute(menuId: string): Promise<Result<boolean, RepositoryError>>;
}

export const RebuildMenuRepository = createAbstraction<IRebuildMenuRepository>(
    "NavigationMenus/RebuildMenuRepository"
);

export namespace RebuildMenuRepository {
    export type Interface = IRebuildMenuRepository;
    export type Params = string;
    export type Error = RepositoryError;
    export type Return = Promise<Result<boolean, RepositoryError>>;
}

export interface IRebuildMenuErrors {
    notFound: NavigationMenuNotFoundError;
    notAuthorized: NavigationMenuNotAuthorizedError;
    persistence: NavigationMenuPersistenceError;
    domain: DomainError;
}

type UseCaseError = IRebuildMenuErrors[keyof IRebuildMenuErrors];

export interface IRebuildMenuUseCase {
    execute(menuId: string): Promise<Result<boolean, UseCaseError>>;
}

export const RebuildMenuUseCase = createAbstraction<IRebuildMenuUseCase>(
    "NavigationMenus/RebuildMenuUseCase"
);

export namespace RebuildMenuUseCase {
    export type Interface = IRebuildMenuUseCase;
    export type Params = string;
    export type Error = UseCaseError;
    export type Return = Promise<Result<boolean, UseCaseError>>;
}
