import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { NotificationNotAuthorizedError } from "~/admin/domain/errors.js";
import type { NotificationNotFoundError } from "~/admin/domain/errors.js";
import type { Notification } from "~/admin/types.js";

export interface IArchiveNotificationParams {
    id: string;
}

export interface IArchiveNotificationErrors {
    notFound: NotificationNotFoundError;
    notAuthorized: NotificationNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IArchiveNotificationErrors[keyof IArchiveNotificationErrors];

/**
 * Moves a notification to the archive.
 */
export interface IArchiveNotificationUseCase {
    execute(params: IArchiveNotificationParams): Promise<Result<Notification, UseCaseError>>;
}

export const ArchiveNotificationUseCase = createAbstraction<IArchiveNotificationUseCase>(
    "Notifications/ArchiveNotificationUseCase"
);

export namespace ArchiveNotificationUseCase {
    export type Interface = IArchiveNotificationUseCase;
    export type Params = IArchiveNotificationParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<Notification, UseCaseError>>;
}
