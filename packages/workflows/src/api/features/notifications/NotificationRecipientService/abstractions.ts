import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { ReviewData } from "~/api/domain/review/types.js";
import type { WorkflowPersistenceError } from "~/api/domain/workflow/errors.js";
import type { ReviewValidationError } from "~/api/domain/review/errors.js";
import type { NotificationTransport } from "~/api/features/notifications/NotificationTransport/abstractions.js";

/** A person a notification goes to: an id and the name messages show (R194). */
export interface NotificationRecipient {
    id: string;
    displayName: string;
}

/** A pool recipient and the step's candidate teams they are in, in the step's order (R183). */
export interface NotificationPoolRecipient extends NotificationRecipient {
    teamIds: string[];
}

/** An admin user a notification may go to: the e-mail data and the teams read checks need. */
export interface NotificationUser extends NotificationTransport.User {
    /** The user's team ids, as stored on the admin user. */
    teams: string[];
}

export interface NotificationPoolParams {
    review: ReviewData;
    /** The step that reached the pool. */
    stepId: string;
    /** The notification time: exclusion expiry is evaluated at this instant (R118). */
    now: Date;
}

export interface INotificationRecipientService {
    /**
     * The people a pool step is announced to (R183, R194): the members of the step's candidate
     * teams, without the requester, without an active exclusion and only those who can read the
     * target. Each carries the step's candidate teams they are in (`teamIds`, the step's order).
     * Fails when the step is not in the review or routing fails.
     */
    listPool(
        params: NotificationPoolParams
    ): Promise<
        Result<NotificationPoolRecipient[], WorkflowPersistenceError | ReviewValidationError>
    >;
    /**
     * The e-mail data and teams of users by id (R194). Ids with no user (an api-key requester,
     * A67) are omitted. Runs the lookup without authorization, and only that. Users are returned
     * as stored: no address filtering here, a transport decides what it can use (the e-mail
     * transport filters addresses). A failed Result's message can embed addresses, so callers
     * must not log `error.message`: only `error.code` and `error.name` (R196).
     */
    listUsers(ids: string[]): Promise<Result<NotificationUser[], WorkflowPersistenceError>>;
}

/**
 * Finds the people a notification goes to. Internal (D132): no permission check. A failed or
 * throwing dependency is a failed Result; the caller logs it (R196).
 */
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
