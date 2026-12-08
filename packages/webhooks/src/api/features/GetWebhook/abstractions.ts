import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { Webhook } from "~/api/domain/Webhook.js";
import type { WebhookNotFoundError } from "~/api/domain/errors.js";
import type { WebhookModelNotFoundError } from "~/api/domain/errors.js";
import type { WebhookPersistenceError } from "~/api/domain/errors.js";
import type { WebhookNotAuthorizedError } from "~/api/domain/errors.js";
import type { WebhookValidationError } from "~/api/domain/errors.js";

type IError =
    | WebhookNotFoundError
    | WebhookModelNotFoundError
    | WebhookPersistenceError
    | WebhookNotAuthorizedError
    | WebhookValidationError;

export interface IGetWebhookUseCase {
    execute(id: string): Promise<Result<Webhook, IError>>;
}

export const GetWebhookUseCase = createAbstraction<IGetWebhookUseCase>(
    "Webhooks/GetWebhookUseCase"
);

export namespace GetWebhookUseCase {
    export type Interface = IGetWebhookUseCase;
    export type Error = IError;
}

export interface IGetWebhookRepository {
    execute(id: string): Promise<Result<Webhook, IError>>;
}

export const GetWebhookRepository = createAbstraction<IGetWebhookRepository>(
    "Webhooks/GetWebhookRepository"
);

export namespace GetWebhookRepository {
    export type Interface = IGetWebhookRepository;
    export type Error = IError;
}
