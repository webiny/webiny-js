import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelope } from "@webiny/app/features/graphqlClient/index.js";
import type { BackgroundTaskSettings } from "~/admin/shared/types.js";
import { UpdateBackgroundTaskSettingsGateway as GatewayAbstraction } from "./abstractions.js";
import { type UpdateBackgroundTaskSettingsInput } from "./abstractions.js";

const UPDATE_BACKGROUND_TASK_SETTINGS = /* GraphQL */ `
    mutation UpdateBackgroundTaskSettings($input: UpdateBackgroundTaskSettingsInput!) {
        backgroundTasks {
            updateSettings(input: $input) {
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

type UpdateBackgroundTaskSettingsResponse = {
    backgroundTasks: {
        updateSettings: GraphQLResponseEnvelope<BackgroundTaskSettings>;
    };
};

class UpdateBackgroundTaskSettingsGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private readonly client: MainGraphQLClient.Interface) {}

    async execute(input: UpdateBackgroundTaskSettingsInput): GatewayAbstraction.Return {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<UpdateBackgroundTaskSettingsResponse>({
                query: UPDATE_BACKGROUND_TASK_SETTINGS,
                variables: { input }
            });
            return response.backgroundTasks.updateSettings;
        });
        return data;
    }
}

export const UpdateBackgroundTaskSettingsGateway = GatewayAbstraction.createImplementation({
    implementation: UpdateBackgroundTaskSettingsGatewayImpl,
    dependencies: [MainGraphQLClient]
});
