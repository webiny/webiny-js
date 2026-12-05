import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { FrontendSettingsNotAuthorizedError } from "~/admin/domain/errors.js";
import type { IFrontendSettings } from "~/shared/types.js";

// Use Case

export interface IGetFrontendSettingsErrors {
    notAuthorized: FrontendSettingsNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IGetFrontendSettingsErrors[keyof IGetFrontendSettingsErrors];

export interface IGetFrontendSettingsUseCase {
    execute(): Promise<Result<IFrontendSettings, UseCaseError>>;
}

export const GetFrontendSettingsUseCase = createAbstraction<IGetFrontendSettingsUseCase>(
    "FrontendSettings/Admin/GetSettingsUseCase"
);

export namespace GetFrontendSettingsUseCase {
    export type Interface = IGetFrontendSettingsUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<IFrontendSettings, UseCaseError>>;
}

// Repository

export interface IGetFrontendSettingsRepositoryErrors {
    notAuthorized: FrontendSettingsNotAuthorizedError;
    domain: DomainError;
}

type RepositoryError =
    IGetFrontendSettingsRepositoryErrors[keyof IGetFrontendSettingsRepositoryErrors];

export interface IGetFrontendSettingsRepository {
    /**
     * Loads the settings once and caches them. Settings that were never saved are not a failure:
     * they come back as the defaults.
     */
    execute(): Promise<Result<IFrontendSettings, RepositoryError>>;
}

export const GetFrontendSettingsRepository = createAbstraction<IGetFrontendSettingsRepository>(
    "FrontendSettings/Admin/GetSettingsRepository"
);

export namespace GetFrontendSettingsRepository {
    export type Interface = IGetFrontendSettingsRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<IFrontendSettings, RepositoryError>>;
}

// Gateway

export interface IGetFrontendSettingsGateway {
    /** Resolves `null` when no settings are saved yet. */
    execute(): Promise<IFrontendSettings | null>;
}

export const GetFrontendSettingsGateway = createAbstraction<IGetFrontendSettingsGateway>(
    "FrontendSettings/Admin/GetSettingsGateway"
);

export namespace GetFrontendSettingsGateway {
    export type Interface = IGetFrontendSettingsGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<IFrontendSettings | null>;
}
