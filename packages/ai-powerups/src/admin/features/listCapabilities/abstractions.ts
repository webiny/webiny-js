import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";

export interface AiCapability {
    id: string;
    label: string;
    description: string;
    defaultRole: string;
}

// Gateway

export interface IListCapabilitiesGateway {
    execute(): Promise<AiCapability[]>;
}

export const ListCapabilitiesGateway = createAbstraction<IListCapabilitiesGateway>(
    "AiPowerUps/ListCapabilitiesGateway"
);
export namespace ListCapabilitiesGateway {
    export type Interface = IListCapabilitiesGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<AiCapability[]>;
}

// Repository

export interface IListCapabilitiesRepositoryErrors {
    domain: DomainError;
}

type RepositoryError = IListCapabilitiesRepositoryErrors[keyof IListCapabilitiesRepositoryErrors];

export interface IListCapabilitiesRepository {
    /** Loads the capabilities into the repository; read them with `getCapabilities()`. */
    execute(): Promise<Result<void, RepositoryError>>;
    getCapabilities(): AiCapability[];
}

export const ListCapabilitiesRepository = createAbstraction<IListCapabilitiesRepository>(
    "AiPowerUps/ListCapabilitiesRepository"
);
export namespace ListCapabilitiesRepository {
    export type Interface = IListCapabilitiesRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<void, RepositoryError>>;
}

// Use Case

export interface IListCapabilitiesErrors {
    domain: DomainError;
}

type UseCaseError = IListCapabilitiesErrors[keyof IListCapabilitiesErrors];

export interface IListCapabilitiesUseCase {
    execute(): Promise<Result<void, UseCaseError>>;
}

export const ListCapabilitiesUseCase = createAbstraction<IListCapabilitiesUseCase>(
    "AiPowerUps/ListCapabilitiesUseCase"
);
export namespace ListCapabilitiesUseCase {
    export type Interface = IListCapabilitiesUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<void, UseCaseError>>;
}
