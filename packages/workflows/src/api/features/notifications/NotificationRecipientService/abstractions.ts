import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { ReviewData } from "~/api/domain/review/types.js";
import type { WorkflowPersistenceError } from "~/api/domain/workflow/errors.js";
import type { ReviewValidationError } from "~/api/domain/review/errors.js";
import type { NotificationTransport } from "~/api/features/notifications/NotificationTransport/abstractions.js";

export interface NotificationRecipient {
    id: string;
    displayName: string;
}

export interface NotificationPoolRecipient extends NotificationRecipient {
    teamIds: string[];
}

export interface NotificationUser extends NotificationTransport.User {
    teams: string[];
}

export interface NotificationPoolParams {
    review: ReviewData;
    stepId: string;
    now: Date;
}

export interface INotificationRecipientService {
    listPool(
        params: NotificationPoolParams
    ): Promise<
        Result<NotificationPoolRecipient[], WorkflowPersistenceError | ReviewValidationError>
    >;
    listUsers(ids: string[]): Promise<Result<NotificationUser[], WorkflowPersistenceError>>;
}

export const NotificationRecipientService = createAbstraction<INotificationRecipientService>(
    "NotificationRecipientService"
);

export namespace NotificationRecipientService {
    export type Interface = INotificationRecipientService;
    export type Recipient = NotificationRecipient;
    export type PoolRecipient = NotificationPoolRecipient;
    export type PoolParams = NotificationPoolParams;
    export type User = NotificationUser;
    export type Error = WorkflowPersistenceError;
    export type PoolReturn = Promise<
        Result<NotificationPoolRecipient[], WorkflowPersistenceError | ReviewValidationError>
    >;
    export type UsersReturn = Promise<Result<NotificationUser[], WorkflowPersistenceError>>;
}
