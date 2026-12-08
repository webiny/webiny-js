import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { WebhookNotAuthorizedError } from "~/admin/domain/errors.js";
import type { WebhookPersistenceError } from "~/admin/domain/errors.js";
import type { WebhookValidationError } from "~/admin/domain/errors.js";
import type { WebhookSettings } from "~/admin/shared/types.js";

export interface UpdateWebhookSettingsInput {
    signingSecret?: string;
    deliveryRetentionDays?: number;
}

// Gateway

export interface IUpdateWebhookSettingsGateway {
    execute(input: UpdateWebhookSettingsInput): Promise<WebhookSettings>;
}

export const UpdateWebhookSettingsGateway = createAbstraction<IUpdateWebhookSettingsGateway>(
    "UpdateWebhookSettingsGateway"
);

export namespace UpdateWebhookSettingsGateway {
    export type Interface = IUpdateWebhookSettingsGateway;
    export type Params = UpdateWebhookSettingsInput;
    // Thrown, never returned: the use case turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<WebhookSettings>;
}

// Use Case

export interface IUpdateWebhookSettingsErrors {
    validation: WebhookValidationError;
    notAuthorized: WebhookNotAuthorizedError;
    persistence: WebhookPersistenceError;
    domain: DomainError;
}

type UseCaseError = IUpdateWebhookSettingsErrors[keyof IUpdateWebhookSettingsErrors];

export interface IUpdateWebhookSettingsUseCase {
    execute(input: UpdateWebhookSettingsInput): Promise<Result<WebhookSettings, UseCaseError>>;
}

export const UpdateWebhookSettingsUseCase = createAbstraction<IUpdateWebhookSettingsUseCase>(
    "UpdateWebhookSettingsUseCase"
);

export namespace UpdateWebhookSettingsUseCase {
    export type Interface = IUpdateWebhookSettingsUseCase;
    export type Params = UpdateWebhookSettingsInput;
    export type Error = UseCaseError;
    export type Return = Promise<Result<WebhookSettings, UseCaseError>>;
}
