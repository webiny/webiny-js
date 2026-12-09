import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { NavigationMenuNotAuthorizedError } from "~/admin/domain/errors.js";
import type { CodeChanges } from "~/admin/domain/settings/CodeChanges.js";

// Gateway

export interface IGetCodeChangesGateway {
    execute(): Promise<CodeChanges>;
}

export const GetCodeChangesGateway = createAbstraction<IGetCodeChangesGateway>(
    "NavigationMenus/GetCodeChangesGateway"
);

export namespace GetCodeChangesGateway {
    export type Interface = IGetCodeChangesGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<CodeChanges>;
}

// Repository

export interface IGetCodeChangesRepositoryErrors {
    notAuthorized: NavigationMenuNotAuthorizedError;
    domain: DomainError;
}

type RepositoryError = IGetCodeChangesRepositoryErrors[keyof IGetCodeChangesRepositoryErrors];

export interface IGetCodeChangesRepository {
    execute(): Promise<Result<CodeChanges, RepositoryError>>;
}

export const GetCodeChangesRepository = createAbstraction<IGetCodeChangesRepository>(
    "NavigationMenus/GetCodeChangesRepository"
);

export namespace GetCodeChangesRepository {
    export type Interface = IGetCodeChangesRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<CodeChanges, RepositoryError>>;
}

// Use Case

export interface IGetCodeChangesErrors {
    notAuthorized: NavigationMenuNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IGetCodeChangesErrors[keyof IGetCodeChangesErrors];

export interface IGetCodeChangesUseCase {
    execute(): Promise<Result<CodeChanges, UseCaseError>>;
}

export const GetCodeChangesUseCase = createAbstraction<IGetCodeChangesUseCase>(
    "NavigationMenus/GetCodeChangesUseCase"
);

export namespace GetCodeChangesUseCase {
    export type Interface = IGetCodeChangesUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<CodeChanges, UseCaseError>>;
}
