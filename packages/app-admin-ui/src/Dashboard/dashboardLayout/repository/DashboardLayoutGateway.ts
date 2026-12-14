import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/abstractions.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import { DashboardLayoutGateway as GatewayAbstraction } from "./abstractions.js";
import type { DashboardLayoutData } from "../types.js";

interface DashboardError {
    code: string | null;
    message: string;
    data: Record<string, any> | null;
}

interface ListDashboardsResponse {
    dashboard: {
        listDashboards: { data: DashboardLayoutData[] | null; error: DashboardError | null };
    };
}

interface UpdateDashboardResponse {
    dashboard: {
        updateDashboard: { data: DashboardLayoutData | null; error: DashboardError | null };
    };
}

const LIST_DASHBOARDS_QUERY = /* GraphQL */ `
    query ListDashboards {
        dashboard {
            listDashboards {
                data {
                    columns
                    hidden
                    columnCount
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

const UPDATE_DASHBOARD_MUTATION = /* GraphQL */ `
    mutation UpdateDashboard($data: DashboardInput!) {
        dashboard {
            updateDashboard(data: $data) {
                data {
                    columns
                    hidden
                    columnCount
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

class DashboardLayoutGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async get(): Promise<DashboardLayoutData | null> {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<ListDashboardsResponse>({
                query: LIST_DASHBOARDS_QUERY
            });

            const { data, error } = response.dashboard.listDashboards;
            // Each user has at most one dashboard for now.
            return { data: data?.[0] ?? null, error };
        });
        return data;
    }

    async save(layout: DashboardLayoutData): Promise<DashboardLayoutData> {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<UpdateDashboardResponse>({
                query: UPDATE_DASHBOARD_MUTATION,
                variables: { data: layout }
            });

            const { data, error } = response.dashboard.updateDashboard;
            return { data: data ?? layout, error };
        });
        return data;
    }
}

export const DashboardLayoutGateway = GatewayAbstraction.createImplementation({
    implementation: DashboardLayoutGatewayImpl,
    dependencies: [MainGraphQLClient]
});
