import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { WorkflowsNotAuthorizedError } from "~/domain/permissions/errors.js";
import type { NotificationTransport } from "~/editor/domain/types.js";

export interface IListNotificationTransportsErrors {
    notAuthorized: WorkflowsNotAuthorizedError;
    gateway: GatewayError;
}

type UseCaseError = IListNotificationTransportsErrors[keyof IListNotificationTransportsErrors];

/*
 * Lists the notification transports a step can notify through. A failure is the failed `Result`:
 * the API's error as a `GatewayError` with its code and data.
 */
export interface IListNotificationTransportsUseCase {
    execute(): Promise<Result<NotificationTransport[], UseCaseError>>;
}

export const ListNotificationTransportsUseCase =
    createAbstraction<IListNotificationTransportsUseCase>(
        "Workflows/ListNotificationTransportsUseCase"
    );

export namespace ListNotificationTransportsUseCase {
    export type Interface = IListNotificationTransportsUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<NotificationTransport[], UseCaseError>>;
}
