import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelopeError } from "@webiny/app/features/graphqlClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import type { NavigationSettingsData } from "~/admin/domain/settings/NavigationSettingsData.js";
import type { SettingsFieldInfo } from "~/admin/domain/settings/SettingsFieldInfo.js";
import { SETTINGS_FIELDS_SELECTION } from "~/admin/features/settingsFieldsSelection.js";
import { LoadNavigationSettingsGateway as GatewayAbstraction } from "./abstractions/index.js";

const LOAD_NAVIGATION_SETTINGS = /* GraphQL */ `
    query LoadNavigationSettings {
        navigationMenus {
            getSettings {
                data {
                    settings {
                        global
                        languages
                    }
                    hash
                }
                error {
                    code
                    message
                    data
                }
            }
            listSettingsFields {
                ${SETTINGS_FIELDS_SELECTION}
            }
        }
    }
`;

interface Envelope<TData> {
    data: TData | null;
    error: GraphQLResponseEnvelopeError | null;
}

interface SettingsStateData {
    settings: NavigationSettingsData;
    hash: string;
}

interface LoadNavigationSettingsNavigationMenus {
    getSettings: Envelope<SettingsStateData>;
    listSettingsFields: Envelope<SettingsFieldInfo[]>;
}

interface LoadNavigationSettingsResponse {
    navigationMenus: LoadNavigationSettingsNavigationMenus;
}

class LoadNavigationSettingsGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private readonly client: MainGraphQLClient.Interface) {}

    async execute(): GatewayAbstraction.Return {
        const { data: fields } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<LoadNavigationSettingsResponse>({
                query: LOAD_NAVIGATION_SETTINGS
            });
            return { data: response.navigationMenus };
        });

        // Each field answers with its own envelope; the first error, in this order, fails the load.
        const { data: state } = await unwrapGraphQLResponse(async () => fields.getSettings);
        const { data: list } = await unwrapGraphQLResponse(async () => fields.listSettingsFields);

        if (!state || !list) {
            throw new GatewayError({ message: "Could not load the navigation settings." });
        }

        return { settings: state.settings, hash: state.hash, fields: list };
    }
}

export const LoadNavigationSettingsGateway = GatewayAbstraction.createImplementation({
    implementation: LoadNavigationSettingsGatewayImpl,
    dependencies: [MainGraphQLClient]
});
