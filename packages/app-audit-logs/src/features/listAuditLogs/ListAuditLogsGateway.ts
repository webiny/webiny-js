import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { IAuditLogRaw } from "~/types.js";
import type { IAuditLogsMeta } from "~/types.js";
import type { IAuditLogsError } from "~/types.js";
import { ListAuditLogsGateway as GatewayAbstraction } from "./abstractions/index.js";

const LIST_AUDIT_LOGS = /* GraphQL */ `
    query ListAuditLogs(
        $where: ListAuditLogsWhere!
        $sort: AuditLogsSort
        $after: String
        $limit: Number
    ) {
        auditLogs {
            listAuditLogs(where: $where, after: $after, sort: $sort, limit: $limit) {
                data {
                    id
                    createdBy {
                        id
                        displayName
                        type
                    }
                    createdOn
                    app
                    action
                    message
                    entity
                    entityId
                    tags
                    expiresAt
                    content
                }
                meta {
                    hasMoreItems
                    cursor
                }
                error {
                    message
                    code
                    data
                    stack
                }
            }
        }
    }
`;

interface ListAuditLogsResponse {
    auditLogs: {
        listAuditLogs: {
            data: IAuditLogRaw[] | null;
            meta: IAuditLogsMeta | null;
            error: IAuditLogsError | null;
        };
    };
}

class ListAuditLogsGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private readonly client: MainGraphQLClient.Interface) {}

    async execute(params: GatewayAbstraction.Params): GatewayAbstraction.Return {
        const { data, meta } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<ListAuditLogsResponse>({
                query: LIST_AUDIT_LOGS,
                variables: params
            });

            return response.auditLogs.listAuditLogs;
        });

        return {
            data: data || [],
            meta: meta || { hasMoreItems: false, cursor: null }
        };
    }
}

export const ListAuditLogsGateway = GatewayAbstraction.createImplementation({
    implementation: ListAuditLogsGatewayImpl,
    dependencies: [MainGraphQLClient]
});
