import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelope } from "@webiny/app/features/graphqlClient/index.js";
import type { BackgroundTaskSettings } from "~/admin/shared/types.js";
import { GetBackgroundTaskSettingsGateway as GatewayAbstraction } from "./abstractions.js";

const GET_BACKGROUND_TASK_SETTINGS = /* GraphQL */ `
    query GetBackgroundTaskSettings {
        backgroundTasks {
            getSettings {
                data {
                    retentionDays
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

type GetBackgroundTaskSettingsResponse = {
    backgroundTasks: {
        getSettings: GraphQLResponseEnvelope<BackgroundTaskSettings>;
    };
};

class GetBackgroundTaskSettingsGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private readonly client: MainGraphQLClient.Interface) {}

    async execute(): GatewayAbstraction.Return {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<GetBackgroundTaskSettingsResponse>({
                query: GET_BACKGROUND_TASK_SETTINGS
            });
            return response.backgroundTasks.getSettings;
        });
        return data;
    }
}

export const GetBackgroundTaskSettingsGateway = GatewayAbstraction.createImplementation({
    implementation: GetBackgroundTaskSettingsGatewayImpl,
    dependencies: [MainGraphQLClient]
});
