import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { NotificationNotAuthorizedError } from "~/admin/domain/errors.js";
import type { NotificationsGateway } from "~/admin/features/api/abstractions.js";

export type IListNotificationsParams = NotificationsGateway.ListParams;

export interface IListNotificationsErrors {
    notAuthorized: NotificationNotAuthorizedError;
    gateway: GatewayError;
}

type UseCaseError = IListNotificationsErrors[keyof IListNotificationsErrors];

/**
 * Lists the current user's notifications, filtered by inbox or archive and read state.
 */
export interface IListNotificationsUseCase {
    execute(
        params: IListNotificationsParams
    ): Promise<Result<NotificationsGateway.ListResult, UseCaseError>>;
}

export const ListNotificationsUseCase = createAbstraction<IListNotificationsUseCase>(
    "Notifications/ListNotificationsUseCase"
);

export namespace ListNotificationsUseCase {
    export type Interface = IListNotificationsUseCase;
    export type Params = IListNotificationsParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<NotificationsGateway.ListResult, UseCaseError>>;
}
