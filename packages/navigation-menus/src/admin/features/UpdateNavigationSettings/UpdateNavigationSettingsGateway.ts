import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelopeError } from "@webiny/app/features/graphqlClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import type { UpdateNavigationSettingsResult } from "~/admin/domain/settings/UpdateNavigationSettingsResult.js";
import type { UpdateNavigationSettingsInput } from "./abstractions/index.js";
import { UpdateNavigationSettingsGateway as GatewayAbstraction } from "./abstractions/index.js";

const UPDATE_NAVIGATION_SETTINGS = /* GraphQL */ `
    mutation UpdateNavigationSettings($input: NavigationSettingsUpdateInput!) {
        navigationMenus {
            updateSettings(input: $input) {
                data {
                    settings {
                        global
                        languages
                    }
                    hash
                    warnings {
                        level
                        language
                        nodeId
                        key
                        code
                        message
                    }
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

interface UpdateNavigationSettingsEnvelope {
    data: UpdateNavigationSettingsResult | null;
    error: GraphQLResponseEnvelopeError | null;
}

interface UpdateNavigationSettingsNavigationMenus {
    updateSettings: UpdateNavigationSettingsEnvelope;
}

interface UpdateNavigationSettingsResponse {
    navigationMenus: UpdateNavigationSettingsNavigationMenus;
}

class UpdateNavigationSettingsGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private readonly client: MainGraphQLClient.Interface) {}

    async execute(input: UpdateNavigationSettingsInput): GatewayAbstraction.Return {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<UpdateNavigationSettingsResponse>({
                query: UPDATE_NAVIGATION_SETTINGS,
                variables: { input }
            });
            return response.navigationMenus.updateSettings;
        });

        if (!data) {
            throw new GatewayError({ message: "Could not save the navigation settings." });
        }

        return data;
    }
}

export const UpdateNavigationSettingsGateway = GatewayAbstraction.createImplementation({
    implementation: UpdateNavigationSettingsGatewayImpl,
    dependencies: [MainGraphQLClient]
});
