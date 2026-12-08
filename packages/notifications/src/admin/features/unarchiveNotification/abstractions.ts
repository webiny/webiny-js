import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { NotificationNotAuthorizedError } from "~/admin/domain/errors.js";
import type { NotificationNotFoundError } from "~/admin/domain/errors.js";
import type { Notification } from "~/admin/types.js";

export interface IUnarchiveNotificationParams {
    id: string;
}

export interface IUnarchiveNotificationErrors {
    notFound: NotificationNotFoundError;
    notAuthorized: NotificationNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IUnarchiveNotificationErrors[keyof IUnarchiveNotificationErrors];

/**
 * Moves an archived notification back to the inbox.
 */
export interface IUnarchiveNotificationUseCase {
    execute(params: IUnarchiveNotificationParams): Promise<Result<Notification, UseCaseError>>;
}

export const UnarchiveNotificationUseCase = createAbstraction<IUnarchiveNotificationUseCase>(
    "Notifications/UnarchiveNotificationUseCase"
);

export namespace UnarchiveNotificationUseCase {
    export type Interface = IUnarchiveNotificationUseCase;
    export type Params = IUnarchiveNotificationParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<Notification, UseCaseError>>;
}
