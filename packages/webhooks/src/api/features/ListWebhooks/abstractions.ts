import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { Webhook } from "~/api/domain/Webhook.js";
import type { WebhookModelNotFoundError } from "~/api/domain/errors.js";
import type { WebhookPersistenceError } from "~/api/domain/errors.js";
import type { WebhookNotAuthorizedError } from "~/api/domain/errors.js";
import type { WebhookValidationError } from "~/api/domain/errors.js";
import type { DateStringInterfaceGenerator } from "@webiny/api";
import type { IdInterfaceGenerator } from "@webiny/api";
import type { TextInterfaceGenerator } from "@webiny/api";
import type { TruthfulInterfaceGenerator } from "@webiny/api";

export interface IListWebhooksInputWhere
    extends
        IdInterfaceGenerator<"id">,
        DateStringInterfaceGenerator<"createdOn">,
        DateStringInterfaceGenerator<"savedOn">,
        TextInterfaceGenerator<"name">,
        TextInterfaceGenerator<"slug">,
        TextInterfaceGenerator<"endpointUrl">,
        TextInterfaceGenerator<"events">,
        TruthfulInterfaceGenerator<"enabled"> {
    //
}

export interface IListWebhooksInput {
    where?: IListWebhooksInputWhere;
    limit?: number;
    after?: string;
    sort?: (`${string}_ASC` | `${string}_DESC`)[];
}

export interface IListMeta {
    cursor: string | null;
    hasMoreItems: boolean;
    totalCount: number;
}

type IError =
    | WebhookModelNotFoundError
    | WebhookPersistenceError
    | WebhookNotAuthorizedError
    | WebhookValidationError;

export interface IListWebhooksOutput {
    items: Webhook[];
    meta: IListMeta;
}

export interface IListWebhooksUseCase {
    execute(input?: IListWebhooksInput): Promise<Result<IListWebhooksOutput, IError>>;
}

export const ListWebhooksUseCase = createAbstraction<IListWebhooksUseCase>(
    "Webhooks/ListWebhooksUseCase"
);

export namespace ListWebhooksUseCase {
    export type Interface = IListWebhooksUseCase;
    export type Output = IListWebhooksOutput;
    export type Error = IError;
}

export interface IListWebhooksRepository {
    execute(input?: IListWebhooksInput): Promise<Result<IListWebhooksOutput, IError>>;
}

export const ListWebhooksRepository = createAbstraction<IListWebhooksRepository>(
    "Webhooks/ListWebhooksRepository"
);

export namespace ListWebhooksRepository {
    export type Interface = IListWebhooksRepository;
    export type Output = IListWebhooksOutput;
    export type Error = IError;
}
