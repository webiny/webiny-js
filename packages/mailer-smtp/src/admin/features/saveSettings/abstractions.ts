import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { MailerSettingsLockedByCodeError } from "@webiny/app-mailer";
import type { MailerSettingsNotAuthorizedError } from "@webiny/app-mailer";
import type { MailerSettingsValidationError } from "@webiny/app-mailer";
import type { UnknownTransportSettingsError } from "@webiny/app-mailer";
import type { MailerSettings } from "~/admin/types.js";
import type { TransportSettings } from "~/admin/types.js";

// Gateway

export interface ISaveSettingsGateway {
    execute(data: TransportSettings): Promise<MailerSettings>;
}

export const SaveSettingsGateway = createAbstraction<ISaveSettingsGateway>(
    "Mailer/SaveSettingsGateway"
);

export namespace SaveSettingsGateway {
    export type Interface = ISaveSettingsGateway;
    // Thrown, never returned: the use case turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<MailerSettings>;
}

// Use Case

export interface ISaveSettingsErrors {
    validation: MailerSettingsValidationError;
    notAuthorized: MailerSettingsNotAuthorizedError;
    lockedByCode: MailerSettingsLockedByCodeError;
    unknownTransport: UnknownTransportSettingsError;
    domain: DomainError;
}

type UseCaseError = ISaveSettingsErrors[keyof ISaveSettingsErrors];

export interface ISaveSettingsUseCase {
    execute(data: TransportSettings): Promise<Result<MailerSettings, UseCaseError>>;
}

export const SaveSettingsUseCase = createAbstraction<ISaveSettingsUseCase>(
    "Mailer/SaveSettingsUseCase"
);

export namespace SaveSettingsUseCase {
    export type Interface = ISaveSettingsUseCase;
    export type Params = TransportSettings;
    export type Error = UseCaseError;
    export type Return = Promise<Result<MailerSettings, UseCaseError>>;
}
