import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { WebhookNotAuthorizedError } from "~/admin/domain/errors.js";
import type { WebhookSettings } from "~/admin/shared/types.js";

// Gateway

export interface IGetWebhookSettingsGateway {
    execute(): Promise<WebhookSettings>;
}

export const GetWebhookSettingsGateway = createAbstraction<IGetWebhookSettingsGateway>(
    "GetWebhookSettingsGateway"
);

export namespace GetWebhookSettingsGateway {
    export type Interface = IGetWebhookSettingsGateway;
    // Thrown, never returned: the use case turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<WebhookSettings>;
}

// Use Case

export interface IGetWebhookSettingsErrors {
    notAuthorized: WebhookNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IGetWebhookSettingsErrors[keyof IGetWebhookSettingsErrors];

export interface IGetWebhookSettingsUseCase {
    execute(): Promise<Result<WebhookSettings, UseCaseError>>;
}

export const GetWebhookSettingsUseCase = createAbstraction<IGetWebhookSettingsUseCase>(
    "GetWebhookSettingsUseCase"
);

export namespace GetWebhookSettingsUseCase {
    export type Interface = IGetWebhookSettingsUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<WebhookSettings, UseCaseError>>;
}
