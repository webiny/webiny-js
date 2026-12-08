import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { SettingsNotAuthorizedError } from "~/domain/settings/errors.js";
import type { SettingsNotFoundError } from "~/domain/settings/errors.js";
import type { SettingsValidationError } from "~/domain/settings/errors.js";
import type { FmSettings } from "../shared/types.js";
import type { FmSettingsInput } from "../shared/types.js";

// Gateway — performs the GraphQL call to retrieve settings.
export interface IGetSettingsGateway {
    /** Resolves to `null` when the API returns no settings and no error. */
    execute(): Promise<FmSettings | null>;
}

export const GetSettingsGateway = createAbstraction<IGetSettingsGateway>("GetSettingsGateway");

export namespace GetSettingsGateway {
    export type Interface = IGetSettingsGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<FmSettings | null>;
}

// Gateway — performs the GraphQL mutation to save settings.
export interface ISaveSettingsGateway {
    /** Resolves to `null` when the API returns no settings and no error. */
    execute(data: FmSettingsInput): Promise<FmSettings | null>;
}

export const SaveSettingsGateway = createAbstraction<ISaveSettingsGateway>("SaveSettingsGateway");

export namespace SaveSettingsGateway {
    export type Interface = ISaveSettingsGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<FmSettings | null>;
}

// Repository — caches settings as MobX observable state.
export interface IGetSettingsRepositoryErrors {
    notFound: SettingsNotFoundError;
    notAuthorized: SettingsNotAuthorizedError;
    domain: DomainError;
}

type RepositoryError = IGetSettingsRepositoryErrors[keyof IGetSettingsRepositoryErrors];

export interface ISaveSettingsRepositoryErrors {
    notFound: SettingsNotFoundError;
    notAuthorized: SettingsNotAuthorizedError;
    validation: SettingsValidationError;
    domain: DomainError;
}

type SaveRepositoryError = ISaveSettingsRepositoryErrors[keyof ISaveSettingsRepositoryErrors];

export interface IGetSettingsRepository {
    execute(): Promise<Result<FmSettings, RepositoryError>>;
    save(data: FmSettingsInput): Promise<Result<FmSettings, SaveRepositoryError>>;
    /** The settings of the last successful load or save. Synchronous: it reads memory. */
    readonly settings: FmSettings | null;
}

export const GetSettingsRepository =
    createAbstraction<IGetSettingsRepository>("GetSettingsRepository");

export namespace GetSettingsRepository {
    export type Interface = IGetSettingsRepository;
    export type Error = RepositoryError;
    export type SaveError = SaveRepositoryError;
    export type Return = Promise<Result<FmSettings, RepositoryError>>;
    export type SaveReturn = Promise<Result<FmSettings, SaveRepositoryError>>;
}

// UseCase — orchestrates a single get-settings operation.
export interface IGetSettingsErrors {
    notFound: SettingsNotFoundError;
    notAuthorized: SettingsNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IGetSettingsErrors[keyof IGetSettingsErrors];

export interface IGetSettingsUseCase {
    execute(): Promise<Result<FmSettings, UseCaseError>>;
}

export const GetSettingsUseCase = createAbstraction<IGetSettingsUseCase>("GetSettingsUseCase");

export namespace GetSettingsUseCase {
    export type Interface = IGetSettingsUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<FmSettings, UseCaseError>>;
}
