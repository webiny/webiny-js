import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";

// Gateway

export interface IDescribeNodeTypeGateway {
    execute(type: string, input?: Record<string, unknown>): Promise<unknown>;
}

export const DescribeNodeTypeGateway = createAbstraction<IDescribeNodeTypeGateway>(
    "NavigationMenus/DescribeNodeTypeGateway"
);

export namespace DescribeNodeTypeGateway {
    export type Interface = IDescribeNodeTypeGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<unknown>;
}

// Repository

export interface IDescribeNodeTypeRepositoryErrors {
    notAuthorized: NavigationMenuNotAuthorizedError;
    domain: DomainError;
}

type RepositoryError = IDescribeNodeTypeRepositoryErrors[keyof IDescribeNodeTypeRepositoryErrors];

export interface IDescribeNodeTypeRepository {
    execute(
        type: string,
        input?: Record<string, unknown>
    ): Promise<Result<unknown, RepositoryError>>;
}

export const DescribeNodeTypeRepository = createAbstraction<IDescribeNodeTypeRepository>(
    "NavigationMenus/DescribeNodeTypeRepository"
);

export namespace DescribeNodeTypeRepository {
    export type Interface = IDescribeNodeTypeRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<unknown, RepositoryError>>;
}

// Use Case

/**
 * An app error such as `NavigationMenusCms/Model/NotFound` arrives as a `DomainError` with the
 * API's code: read it with `error.is(code)`.
 */
export interface IDescribeNodeTypeErrors {
    notAuthorized: NavigationMenuNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IDescribeNodeTypeErrors[keyof IDescribeNodeTypeErrors];

export interface IDescribeNodeTypeUseCase {
    execute(type: string, input?: Record<string, unknown>): Promise<Result<unknown, UseCaseError>>;
}

export const DescribeNodeTypeUseCase = createAbstraction<IDescribeNodeTypeUseCase>(
    "NavigationMenus/DescribeNodeTypeUseCase"
);

export namespace DescribeNodeTypeUseCase {
    export type Interface = IDescribeNodeTypeUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<unknown, UseCaseError>>;
}
