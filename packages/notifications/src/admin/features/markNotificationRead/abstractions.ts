import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type {
    NotificationNotAuthorizedError,
    NotificationNotFoundError
} from "~/admin/domain/errors.js";
import type { Notification } from "~/admin/types.js";

export interface IMarkNotificationReadParams {
    id: string;
}

export interface IMarkNotificationReadErrors {
    notFound: NotificationNotFoundError;
    notAuthorized: NotificationNotAuthorizedError;
    gateway: GatewayError;
}

type UseCaseError = IMarkNotificationReadErrors[keyof IMarkNotificationReadErrors];

/**
 * Marks one notification as read.
 */
export interface IMarkNotificationReadUseCase {
    execute(params: IMarkNotificationReadParams): Promise<Result<Notification, UseCaseError>>;
}

export const MarkNotificationReadUseCase = createAbstraction<IMarkNotificationReadUseCase>(
    "Notifications/MarkNotificationReadUseCase"
);

export namespace MarkNotificationReadUseCase {
    export type Interface = IMarkNotificationReadUseCase;
    export type Params = IMarkNotificationReadParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<Notification, UseCaseError>>;
}
