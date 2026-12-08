import type { Result } from "@webiny/feature/api";
import { createAbstraction } from "@webiny/feature/api";
import type { INotification } from "~/api/domain/notification/abstractions.js";
import type { INotificationValues } from "~/api/domain/notification/abstractions.js";
import type { NotificationIdentity } from "~/api/domain/notification/abstractions.js";
import type { NotificationLink } from "~/api/domain/notification/abstractions.js";
import type { NotificationType } from "~/api/domain/notification/abstractions.js";
import type { NotificationPersistenceError } from "~/api/domain/notification/errors.js";

export interface ICreateNotificationInput {
    recipientId: string;
    type: NotificationType;
    actor: NotificationIdentity;
    title: string;
    snippet?: string | null;
    link?: NotificationLink | null;
}

export interface ICreateNotificationUseCase {
    execute(
        input: ICreateNotificationInput
    ): Promise<Result<INotification, NotificationPersistenceError>>;
}

export const CreateNotificationUseCase = createAbstraction<ICreateNotificationUseCase>(
    "CreateNotificationUseCase"
);

export namespace CreateNotificationUseCase {
    export type Interface = ICreateNotificationUseCase;
    export type Input = ICreateNotificationInput;
}

export interface ICreateNotificationRepository {
    execute(
        values: INotificationValues
    ): Promise<Result<INotification, NotificationPersistenceError>>;
}

export const CreateNotificationRepository = createAbstraction<ICreateNotificationRepository>(
    "CreateNotificationRepository"
);

export namespace CreateNotificationRepository {
    export type Interface = ICreateNotificationRepository;
    export type Return = Promise<Result<INotification, NotificationPersistenceError>>;
}
