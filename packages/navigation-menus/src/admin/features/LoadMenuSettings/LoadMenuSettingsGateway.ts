import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelopeError } from "@webiny/app/features/graphqlClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import type { MenuSettingsContext } from "~/admin/domain/settings/MenuSettingsContext.js";
import type { MenuSettingsLevel } from "~/admin/domain/settings/MenuSettingsContext.js";
import type { SettingsFieldInfo } from "~/admin/domain/settings/SettingsFieldInfo.js";
import { SETTINGS_FIELDS_SELECTION } from "~/admin/features/settingsFieldsSelection.js";
import { LoadMenuSettingsGateway as GatewayAbstraction } from "./abstractions/index.js";

const LOAD_MENU_SETTINGS = /* GraphQL */ `
    query LoadMenuSettings($menuId: ID!) {
        navigationMenus {
            getMenuEffectiveSettings(menuId: $menuId) {
                data {
                    levels {
                        level
                        values
                    }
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

interface EffectiveSettingsLevel {
    level: string;
    values: Record<string, unknown>;
}

interface EffectiveSettingsData {
    levels: EffectiveSettingsLevel[];
}

interface LoadMenuSettingsNavigationMenus {
    getMenuEffectiveSettings: Envelope<EffectiveSettingsData>;
    listSettingsFields: Envelope<SettingsFieldInfo[]>;
}

interface LoadMenuSettingsResponse {
    navigationMenus: LoadMenuSettingsNavigationMenus;
}

class LoadMenuSettingsGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private readonly client: MainGraphQLClient.Interface) {}

    async execute(menuId: string): GatewayAbstraction.Return {
        const { data: fields } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<LoadMenuSettingsResponse>({
                query: LOAD_MENU_SETTINGS,
                variables: { menuId }
            });
            return { data: response.navigationMenus };
        });

        // Each field answers with its own envelope; the first error, in this order, fails the load.
        const { data: effective } = await unwrapGraphQLResponse(
            async () => fields.getMenuEffectiveSettings
        );
        const { data: list } = await unwrapGraphQLResponse(async () => fields.listSettingsFields);

        if (!effective || !list) {
            throw new GatewayError({ message: "Could not load the menu settings." });
        }

        const context: MenuSettingsContext = {
            levels: effective.levels.filter(LoadMenuSettingsGatewayImpl.isInheritedLevel),
            fields: list
        };
        return context;
    }

    private static isInheritedLevel(level: EffectiveSettingsLevel): level is MenuSettingsLevel {
        return level.level === "language" || level.level === "global";
    }
}

export const LoadMenuSettingsGateway = GatewayAbstraction.createImplementation({
    implementation: LoadMenuSettingsGatewayImpl,
    dependencies: [MainGraphQLClient]
});
