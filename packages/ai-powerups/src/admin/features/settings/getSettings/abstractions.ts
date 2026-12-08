import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { IAiPowerUpsSettings } from "~/admin/features/settings/shared/abstractions.js";

// Use Case

export interface IGetSettingsErrors {
    domain: DomainError;
}

type UseCaseError = IGetSettingsErrors[keyof IGetSettingsErrors];

export interface IGetSettingsUseCase {
    execute(): Promise<Result<IAiPowerUpsSettings, UseCaseError>>;
}

export const GetSettingsUseCase = createAbstraction<IGetSettingsUseCase>(
    "AiPowerUps/GetSettingsUseCase"
);
export namespace GetSettingsUseCase {
    export type Interface = IGetSettingsUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<IAiPowerUpsSettings, UseCaseError>>;
}

// Repository

export interface IGetSettingsRepositoryErrors {
    domain: DomainError;
}

type RepositoryError = IGetSettingsRepositoryErrors[keyof IGetSettingsRepositoryErrors];

export interface IGetSettingsRepository {
    execute(): Promise<Result<IAiPowerUpsSettings, RepositoryError>>;
}

export const GetSettingsRepository = createAbstraction<IGetSettingsRepository>(
    "AiPowerUps/GetSettingsRepository"
);
export namespace GetSettingsRepository {
    export type Interface = IGetSettingsRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<IAiPowerUpsSettings, RepositoryError>>;
}

// Gateway

export interface IGetSettingsGateway {
    execute(): Promise<IAiPowerUpsSettings>;
}

export const GetSettingsGateway = createAbstraction<IGetSettingsGateway>(
    "AiPowerUps/GetSettingsGateway"
);
export namespace GetSettingsGateway {
    export type Interface = IGetSettingsGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<IAiPowerUpsSettings>;
}
