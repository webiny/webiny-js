import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";

export type AiModel = {
    providerId: string;
    providerName: string;
    modelId: string;
    modelName: string;
    deprecated: Date | undefined;
    endOfLife: Date | undefined;
};

// Use Case

export interface IListModelsErrors {
    domain: DomainError;
}

type UseCaseError = IListModelsErrors[keyof IListModelsErrors];

export interface IListModelsUseCase {
    execute(): Promise<Result<void, UseCaseError>>;
}

export const ListModelsUseCase = createAbstraction<IListModelsUseCase>(
    "AiPowerUps/ListModelsUseCase"
);
export namespace ListModelsUseCase {
    export type Interface = IListModelsUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<void, UseCaseError>>;
}

// Repository

export interface IListModelsRepositoryErrors {
    domain: DomainError;
}

type RepositoryError = IListModelsRepositoryErrors[keyof IListModelsRepositoryErrors];

export interface IListModelsRepository {
    /** Loads the models into the repository; read them with `getModels()`. */
    execute(): Promise<Result<void, RepositoryError>>;
    getModels(): AiModel[];
}

export const ListModelsRepository = createAbstraction<IListModelsRepository>(
    "AiPowerUps/ListModelsRepository"
);
export namespace ListModelsRepository {
    export type Interface = IListModelsRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<void, RepositoryError>>;
}

// Gateway

export interface IListModelsGateway {
    execute(): Promise<AiModel[]>;
}

export const ListModelsGateway = createAbstraction<IListModelsGateway>(
    "AiPowerUps/ListModelsGateway"
);
export namespace ListModelsGateway {
    export type Interface = IListModelsGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<AiModel[]>;
}
