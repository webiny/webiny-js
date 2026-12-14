import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { WorkflowsNotAuthorizedError } from "~/admin/domain/permissions/errors.js";
import type { NotificationTransport } from "~/admin/editor/domain/types.js";

export interface IListNotificationTransportsErrors {
    notAuthorized: WorkflowsNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IListNotificationTransportsErrors[keyof IListNotificationTransportsErrors];

/*
 * Lists the notification transports a step can notify through. A failure is the failed `Result`:
 * the API's error as a `DomainError` with its code and data.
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
