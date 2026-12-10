import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type {
    NavigationMenuNotAuthorizedError,
    NavigationMenuNotFoundError,
    NavigationMenuValidationError
} from "~/admin/domain/errors.js";

// Gateway

export interface IRetryMenuGroupDuplicateGateway {
    execute(groupId: string): Promise<void>;
}

export const RetryMenuGroupDuplicateGateway = createAbstraction<IRetryMenuGroupDuplicateGateway>(
    "NavigationMenus/RetryMenuGroupDuplicateGateway"
);

export namespace RetryMenuGroupDuplicateGateway {
    export type Interface = IRetryMenuGroupDuplicateGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<void>;
}

// Repository

export interface IRetryMenuGroupDuplicateRepositoryErrors {
    notAuthorized: NavigationMenuNotAuthorizedError;
    notFound: NavigationMenuNotFoundError;
    validation: NavigationMenuValidationError;
    domain: DomainError;
}

type RepositoryError =
    IRetryMenuGroupDuplicateRepositoryErrors[keyof IRetryMenuGroupDuplicateRepositoryErrors];

export interface IRetryMenuGroupDuplicateRepository {
    execute(groupId: string): Promise<Result<void, RepositoryError>>;
}

export const RetryMenuGroupDuplicateRepository =
    createAbstraction<IRetryMenuGroupDuplicateRepository>(
        "NavigationMenus/RetryMenuGroupDuplicateRepository"
    );

export namespace RetryMenuGroupDuplicateRepository {
    export type Interface = IRetryMenuGroupDuplicateRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<void, RepositoryError>>;
}

// Use Case

export interface IRetryMenuGroupDuplicateErrors {
    notAuthorized: NavigationMenuNotAuthorizedError;
    notFound: NavigationMenuNotFoundError;
    validation: NavigationMenuValidationError;
    domain: DomainError;
}

type UseCaseError = IRetryMenuGroupDuplicateErrors[keyof IRetryMenuGroupDuplicateErrors];

export interface IRetryMenuGroupDuplicateUseCase {
    execute(groupId: string): Promise<Result<void, UseCaseError>>;
}

export const RetryMenuGroupDuplicateUseCase = createAbstraction<IRetryMenuGroupDuplicateUseCase>(
    "NavigationMenus/RetryMenuGroupDuplicateUseCase"
);

export namespace RetryMenuGroupDuplicateUseCase {
    export type Interface = IRetryMenuGroupDuplicateUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<void, UseCaseError>>;
}
