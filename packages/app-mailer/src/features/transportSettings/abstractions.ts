import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { MailerSettingsLockedByCodeError } from "~/domain/errors.js";
import type { MailerSettingsNotAuthorizedError } from "~/domain/errors.js";
import type { MailerSettingsValidationError } from "~/domain/errors.js";
import type { UnknownTransportSettingsError } from "~/domain/errors.js";

export type TransportSettingsSource = "code" | "storage" | null;

export interface ITransportSettingsData {
    transport: string;
    // The transport's settings without its secrets. Null when nothing is saved yet.
    settings: Record<string, unknown> | null;
    source: TransportSettingsSource;
}

// Gateway

/**
 * Reads and saves the settings of any transport that registers a `TransportSettingsDefinition` in
 * the API, so a transport's settings form needs no GraphQL of its own. Throws `GatewayError` with
 * the API's code, message and data on failure. Forms call the use cases below, which return a
 * `Result`.
 */
export interface ITransportSettingsGateway {
    get(transport: string): Promise<ITransportSettingsData>;
    save(transport: string, settings: Record<string, unknown>): Promise<ITransportSettingsData>;
}

export const TransportSettingsGateway = createAbstraction<ITransportSettingsGateway>(
    "Mailer/TransportSettingsGateway"
);

export namespace TransportSettingsGateway {
    export type Interface = ITransportSettingsGateway;
    export type Data = ITransportSettingsData;
    // Thrown, never returned: the use cases turn it into a failed `Result`.
    export type Error = GatewayError;
}

// Get Use Case

export interface IGetTransportSettingsErrors {
    notAuthorized: MailerSettingsNotAuthorizedError;
    unknownTransport: UnknownTransportSettingsError;
    domain: DomainError;
}

type GetUseCaseError = IGetTransportSettingsErrors[keyof IGetTransportSettingsErrors];

export interface IGetTransportSettingsUseCase {
    execute(transport: string): Promise<Result<ITransportSettingsData, GetUseCaseError>>;
}

export const GetTransportSettingsUseCase = createAbstraction<IGetTransportSettingsUseCase>(
    "Mailer/GetTransportSettingsUseCase"
);

export namespace GetTransportSettingsUseCase {
    export type Interface = IGetTransportSettingsUseCase;
    export type Error = GetUseCaseError;
    export type Return = Promise<Result<ITransportSettingsData, GetUseCaseError>>;
}

// Save Use Case

export interface ISaveTransportSettingsErrors {
    validation: MailerSettingsValidationError;
    notAuthorized: MailerSettingsNotAuthorizedError;
    lockedByCode: MailerSettingsLockedByCodeError;
    unknownTransport: UnknownTransportSettingsError;
    domain: DomainError;
}

type SaveUseCaseError = ISaveTransportSettingsErrors[keyof ISaveTransportSettingsErrors];

export interface ISaveTransportSettingsParams {
    transport: string;
    settings: Record<string, unknown>;
}

export interface ISaveTransportSettingsUseCase {
    execute(
        params: ISaveTransportSettingsParams
    ): Promise<Result<ITransportSettingsData, SaveUseCaseError>>;
}

export const SaveTransportSettingsUseCase = createAbstraction<ISaveTransportSettingsUseCase>(
    "Mailer/SaveTransportSettingsUseCase"
);

export namespace SaveTransportSettingsUseCase {
    export type Interface = ISaveTransportSettingsUseCase;
    export type Params = ISaveTransportSettingsParams;
    export type Error = SaveUseCaseError;
    export type Return = Promise<Result<ITransportSettingsData, SaveUseCaseError>>;
}
