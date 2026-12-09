import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";

// Gateway

export interface IRebuildAllMenusGateway {
    execute(): Promise<void>;
}

export const RebuildAllMenusGateway = createAbstraction<IRebuildAllMenusGateway>(
    "NavigationMenus/RebuildAllMenusGateway"
);

export namespace RebuildAllMenusGateway {
    export type Interface = IRebuildAllMenusGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<void>;
}

// Repository

export interface IRebuildAllMenusRepositoryErrors {
    notAuthorized: NavigationMenuNotAuthorizedError;
    domain: DomainError;
}

type RepositoryError = IRebuildAllMenusRepositoryErrors[keyof IRebuildAllMenusRepositoryErrors];

export interface IRebuildAllMenusRepository {
    execute(): Promise<Result<void, RepositoryError>>;
}

export const RebuildAllMenusRepository = createAbstraction<IRebuildAllMenusRepository>(
    "NavigationMenus/RebuildAllMenusRepository"
);

export namespace RebuildAllMenusRepository {
    export type Interface = IRebuildAllMenusRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<void, RepositoryError>>;
}

// Use Case

export interface IRebuildAllMenusErrors {
    notAuthorized: NavigationMenuNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IRebuildAllMenusErrors[keyof IRebuildAllMenusErrors];

export interface IRebuildAllMenusUseCase {
    execute(): Promise<Result<void, UseCaseError>>;
}

export const RebuildAllMenusUseCase = createAbstraction<IRebuildAllMenusUseCase>(
    "NavigationMenus/RebuildAllMenusUseCase"
);

export namespace RebuildAllMenusUseCase {
    export type Interface = IRebuildAllMenusUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<void, UseCaseError>>;
}
