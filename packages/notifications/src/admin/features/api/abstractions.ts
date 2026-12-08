import { createAbstraction } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { Notification } from "~/admin/types.js";
import type { NotificationCounts } from "~/admin/types.js";
import type { NotificationsMeta } from "~/admin/types.js";

export interface IListNotificationsParams {
    archived?: boolean;
    read?: boolean;
    limit?: number;
    after?: string | null;
}

export interface IListNotificationsResult {
    items: Notification[];
    meta: NotificationsMeta;
}

/**
 * Multi-method data-access surface for the notifications GraphQL API, shared by the notification
 * use cases. Every failure is thrown as a `GatewayError`. Mutations on an id return `null` when the
 * API answers with no record.
 */
export interface INotificationsGateway {
    list(params: IListNotificationsParams): Promise<IListNotificationsResult>;
    counts(): Promise<NotificationCounts>;
    markRead(id: string): Promise<Notification | null>;
    markAllRead(): Promise<number>;
    archive(id: string): Promise<Notification | null>;
    unarchive(id: string): Promise<Notification | null>;
}

export const NotificationsGateway =
    createAbstraction<INotificationsGateway>("Notifications/Gateway");

export namespace NotificationsGateway {
    export type Interface = INotificationsGateway;
    export type ListParams = IListNotificationsParams;
    export type ListResult = IListNotificationsResult;
    // Thrown, never returned: the use cases turn it into a failed `Result`.
    export type Error = GatewayError;
}
