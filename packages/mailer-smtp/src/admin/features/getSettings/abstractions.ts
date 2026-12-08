import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { MailerSettingsNotAuthorizedError } from "@webiny/app-mailer";
import type { UnknownTransportSettingsError } from "@webiny/app-mailer";
import type { MailerSettings } from "~/admin/types.js";

// Gateway

export interface IGetSettingsGateway {
    /** Resolves `null` when no SMTP settings are saved yet. */
    execute(): Promise<MailerSettings | null>;
}

export const GetSettingsGateway = createAbstraction<IGetSettingsGateway>(
    "Mailer/GetSettingsGateway"
);

export namespace GetSettingsGateway {
    export type Interface = IGetSettingsGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<MailerSettings | null>;
}

// Repository

export interface IGetSettingsRepositoryErrors {
    notAuthorized: MailerSettingsNotAuthorizedError;
    unknownTransport: UnknownTransportSettingsError;
    domain: DomainError;
}

type RepositoryError = IGetSettingsRepositoryErrors[keyof IGetSettingsRepositoryErrors];

export interface IGetSettingsRepository {
    /**
     * Loads the stored SMTP settings. Settings that were never saved are not a failure: they come
     * back empty, with no `source`.
     */
    execute(): Promise<Result<MailerSettings, RepositoryError>>;
    updateSettings(settings: MailerSettings): void;
    readonly settings: MailerSettings | null;
}

export const GetSettingsRepository = createAbstraction<IGetSettingsRepository>(
    "Mailer/GetSettingsRepository"
);

export namespace GetSettingsRepository {
    export type Interface = IGetSettingsRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<MailerSettings, RepositoryError>>;
}

// Use Case

export interface IGetSettingsErrors {
    notAuthorized: MailerSettingsNotAuthorizedError;
    unknownTransport: UnknownTransportSettingsError;
    domain: DomainError;
}

type UseCaseError = IGetSettingsErrors[keyof IGetSettingsErrors];

export interface IGetSettingsUseCase {
    execute(): Promise<Result<MailerSettings, UseCaseError>>;
}

export const GetSettingsUseCase = createAbstraction<IGetSettingsUseCase>(
    "Mailer/GetSettingsUseCase"
);

export namespace GetSettingsUseCase {
    export type Interface = IGetSettingsUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<MailerSettings, UseCaseError>>;
}
