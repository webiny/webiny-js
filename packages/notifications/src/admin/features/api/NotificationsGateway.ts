import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/abstractions.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelope } from "@webiny/app/features/graphqlClient/index.js";
import { NotificationsGateway as GatewayAbstraction } from "./abstractions.js";
import type { IListNotificationsParams } from "./abstractions.js";
import type { IListNotificationsResult } from "./abstractions.js";
import type { Notification } from "~/admin/types.js";
import type { NotificationCounts } from "~/admin/types.js";
import type { NotificationsMeta } from "~/admin/types.js";

const NOTIFICATION_FIELDS = /* GraphQL */ `
    {
        id
        type
        actor {
            id
            displayName
            type
        }
        title
        snippet
        link {
            app
            contentType
            contentId
            locator
            threadId
        }
        read
        readOn
        archived
        archivedOn
        createdOn
    }
`;

const LIST_QUERY = /* GraphQL */ `
    query ListNotifications($where: ListNotificationsWhereInput, $limit: Int, $after: String) {
        notifications {
            listNotifications(where: $where, limit: $limit, after: $after) {
                data ${NOTIFICATION_FIELDS}
                meta { totalCount hasMoreItems cursor }
                error { code message data }
            }
        }
    }
`;

const COUNTS_QUERY = /* GraphQL */ `
    query NotificationCounts {
        notifications {
            notificationCounts {
                data {
                    inbox
                    archive
                    unread
                }
                error {
                    code
                    message
                    data
                }
            }
        }
    }
`;

const MARK_READ = /* GraphQL */ `
    mutation MarkNotificationRead($id: ID!) {
        notifications { markNotificationRead(id: $id) { data ${NOTIFICATION_FIELDS} error { code message data } } }
    }
`;

const MARK_ALL_READ = /* GraphQL */ `
    mutation MarkAllNotificationsRead {
        notifications {
            markAllNotificationsRead {
                data
                error {
                    code
                    message
                    data
                }
            }
        }
    }
`;

const ARCHIVE = /* GraphQL */ `
    mutation ArchiveNotification($id: ID!) {
        notifications { archiveNotification(id: $id) { data ${NOTIFICATION_FIELDS} error { code message data } } }
    }
`;

const UNARCHIVE = /* GraphQL */ `
    mutation UnarchiveNotification($id: ID!) {
        notifications { unarchiveNotification(id: $id) { data ${NOTIFICATION_FIELDS} error { code message data } } }
    }
`;

type Envelope<T> = GraphQLResponseEnvelope<T | null>;

/*
 * Every failure, an error the API answered with or a request that never got an answer, is thrown as
 * a `GatewayError` with the API's own code, message and data. A mutation on an id the API answers
 * with no record returns `null`: the use case knows which NotFound error that is.
 */
class NotificationsGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async list(params: IListNotificationsParams): Promise<IListNotificationsResult> {
        const { data, meta } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<{
                notifications: {
                    listNotifications: Envelope<Notification[]> & {
                        meta: NotificationsMeta | null;
                    };
                };
            }>({
                query: LIST_QUERY,
                variables: {
                    where: { archived: params.archived, read: params.read },
                    limit: params.limit,
                    after: params.after
                }
            });
            return response.notifications.listNotifications;
        });
        return {
            items: data || [],
            meta: meta || { totalCount: 0, hasMoreItems: false, cursor: null }
        };
    }

    async counts(): Promise<NotificationCounts> {
        const { data: counts } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<{
                notifications: { notificationCounts: Envelope<NotificationCounts> };
            }>({ query: COUNTS_QUERY });
            return response.notifications.notificationCounts;
        });
        return counts || { inbox: 0, archive: 0, unread: 0 };
    }

    async markRead(id: string): Promise<Notification | null> {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<{
                notifications: { markNotificationRead: Envelope<Notification> };
            }>({ query: MARK_READ, variables: { id } });
            return response.notifications.markNotificationRead;
        });
        return data;
    }

    async markAllRead(): Promise<number> {
        const { data: count } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<{
                notifications: { markAllNotificationsRead: Envelope<number> };
            }>({ query: MARK_ALL_READ });
            return response.notifications.markAllNotificationsRead;
        });
        return count ?? 0;
    }

    async archive(id: string): Promise<Notification | null> {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<{
                notifications: { archiveNotification: Envelope<Notification> };
            }>({ query: ARCHIVE, variables: { id } });
            return response.notifications.archiveNotification;
        });
        return data;
    }

    async unarchive(id: string): Promise<Notification | null> {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<{
                notifications: { unarchiveNotification: Envelope<Notification> };
            }>({ query: UNARCHIVE, variables: { id } });
            return response.notifications.unarchiveNotification;
        });
        return data;
    }
}

export const NotificationsGateway = GatewayAbstraction.createImplementation({
    implementation: NotificationsGatewayImpl,
    dependencies: [MainGraphQLClient]
});
