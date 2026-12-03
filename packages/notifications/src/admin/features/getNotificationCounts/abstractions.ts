import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { NotificationNotAuthorizedError } from "~/admin/domain/errors.js";
import type { NotificationCounts } from "~/admin/types.js";

export interface IGetNotificationCountsErrors {
    notAuthorized: NotificationNotAuthorizedError;
    gateway: GatewayError;
}

type UseCaseError = IGetNotificationCountsErrors[keyof IGetNotificationCountsErrors];

/**
 * Counts the current user's inbox, archived and unread notifications.
 */
export interface IGetNotificationCountsUseCase {
    execute(): Promise<Result<NotificationCounts, UseCaseError>>;
}

export const GetNotificationCountsUseCase = createAbstraction<IGetNotificationCountsUseCase>(
    "Notifications/GetNotificationCountsUseCase"
);

export namespace GetNotificationCountsUseCase {
    export type Interface = IGetNotificationCountsUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<NotificationCounts, UseCaseError>>;
}
