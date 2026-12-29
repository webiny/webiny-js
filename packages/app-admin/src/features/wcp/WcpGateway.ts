import { createImplementation } from "@webiny/di";
import { ProjectStatus } from "@webiny/wcp";
import { WcpEnvironment } from "@webiny/wcp";
import { WcpGateway as WcpGatewayAbstraction } from "./abstractions.js";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GetWcpProjectResponse } from "./types.js";
import type { WcpProject } from "./types.js";

const GET_WCP_PROJECT = /* GraphQL */ `
    query GetWcpProject {
        wcp {
            getProject {
                data {
                    package {
                        features {
                            status {
                                enabled
                                options
                            }
                        }
                    }
                    environment {
                        id
                    }
                }
                error {
                    message
                    code
                    data
                }
            }
        }
    }
`;

class WcpGraphQLGateway implements WcpGatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async fetchProject(): Promise<WcpProject | null> {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<GetWcpProjectResponse>({
                query: GET_WCP_PROJECT,
                headers: {
                    "x-tenant": "root"
                }
            });
            return response.wcp.getProject;
        });
        if (!data) {
            return null;
        }

        return {
            status: ProjectStatus.fromFeature(data.package?.features.status),
            environment: WcpEnvironment.fromDto(data.environment)
        };
    }
}

export const WcpGateway = createImplementation({
    abstraction: WcpGatewayAbstraction,
    implementation: WcpGraphQLGateway,
    dependencies: [MainGraphQLClient]
});
