import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { IAiPowerUpsSettings } from "~/admin/features/settings/shared/abstractions.js";
import type { SettingsValidationError } from "~/admin/domain/errors.js";

// Use Case

export interface IUpdateSettingsErrors {
    validation: SettingsValidationError;
    domain: DomainError;
}

type UseCaseError = IUpdateSettingsErrors[keyof IUpdateSettingsErrors];

export interface IUpdateSettingsUseCase {
    execute(data: IAiPowerUpsSettings): Promise<Result<IAiPowerUpsSettings, UseCaseError>>;
}

export const UpdateSettingsUseCase = createAbstraction<IUpdateSettingsUseCase>(
    "AiPowerUps/UpdateSettingsUseCase"
);
export namespace UpdateSettingsUseCase {
    export type Interface = IUpdateSettingsUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<IAiPowerUpsSettings, UseCaseError>>;
}

// Repository

export interface IUpdateSettingsRepositoryErrors {
    validation: SettingsValidationError;
    domain: DomainError;
}

type RepositoryError = IUpdateSettingsRepositoryErrors[keyof IUpdateSettingsRepositoryErrors];

export interface IUpdateSettingsRepository {
    execute(data: IAiPowerUpsSettings): Promise<Result<IAiPowerUpsSettings, RepositoryError>>;
}

export const UpdateSettingsRepository = createAbstraction<IUpdateSettingsRepository>(
    "AiPowerUps/UpdateSettingsRepository"
);
export namespace UpdateSettingsRepository {
    export type Interface = IUpdateSettingsRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<IAiPowerUpsSettings, RepositoryError>>;
}

// Gateway

export interface IUpdateSettingsGateway {
    execute(data: IAiPowerUpsSettings): Promise<IAiPowerUpsSettings>;
}

export const UpdateSettingsGateway = createAbstraction<IUpdateSettingsGateway>(
    "AiPowerUps/UpdateSettingsGateway"
);
export namespace UpdateSettingsGateway {
    export type Interface = IUpdateSettingsGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<IAiPowerUpsSettings>;
}
