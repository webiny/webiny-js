import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { NotificationNotAuthorizedError } from "~/admin/domain/errors.js";

export interface IMarkAllNotificationsReadErrors {
    notAuthorized: NotificationNotAuthorizedError;
    gateway: GatewayError;
}

type UseCaseError = IMarkAllNotificationsReadErrors[keyof IMarkAllNotificationsReadErrors];

/**
 * Marks every notification as read, and returns how many changed.
 */
export interface IMarkAllNotificationsReadUseCase {
    execute(): Promise<Result<number, UseCaseError>>;
}

export const MarkAllNotificationsReadUseCase = createAbstraction<IMarkAllNotificationsReadUseCase>(
    "Notifications/MarkAllNotificationsReadUseCase"
);

export namespace MarkAllNotificationsReadUseCase {
    export type Interface = IMarkAllNotificationsReadUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<number, UseCaseError>>;
}
