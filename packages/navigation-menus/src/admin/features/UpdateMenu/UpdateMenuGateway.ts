import { MENU_REVISION_SELECTION } from "~/admin/features/GetMenu/menuRevisionSelection.js";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelopeError } from "@webiny/app/features/graphqlClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import type { MenuWriteResult } from "~/admin/domain/MenuDetails.js";
import type { SettingsLevelName } from "~/admin/domain/settings/SettingsLevelValues.js";
import type { UpdateMenuInput } from "./abstractions/index.js";
import { UpdateMenuGateway as GatewayAbstraction } from "./abstractions/index.js";

const UPDATE_MENU = /* GraphQL */ `
    mutation UpdateMenu($input: NavigationMenuUpdateInput!) {
        navigationMenus {
            updateMenu(input: $input) {
                data {
                    menu {
                        ${MENU_REVISION_SELECTION}
                    }
                    token {
                        systemStamp
                        savedOn
                        latestRevisionId
                        publishedRevisionId
                    }
                    warnings {
                        level
                        nodeId
                        key
                        code
                        message
                    }
                    syncModeChanged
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

interface UpdateMenuWarning {
    level: SettingsLevelName;
    nodeId: string | null;
    key: string;
    code: string;
    message: string;
}

interface UpdateMenuData extends Omit<MenuWriteResult, "warnings"> {
    warnings: UpdateMenuWarning[] | null;
}

interface UpdateMenuEnvelope {
    data: UpdateMenuData | null;
    error: GraphQLResponseEnvelopeError | null;
}

interface UpdateMenuNavigationMenus {
    updateMenu: UpdateMenuEnvelope;
}

interface UpdateMenuResponse {
    navigationMenus: UpdateMenuNavigationMenus;
}

class UpdateMenuGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private readonly client: MainGraphQLClient.Interface) {}

    async execute(input: UpdateMenuInput): GatewayAbstraction.Return {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<UpdateMenuResponse>({
                query: UPDATE_MENU,
                variables: { input }
            });
            return response.navigationMenus.updateMenu;
        });

        if (!data) {
            throw new GatewayError({ message: "Could not save the menu." });
        }

        // The API answers with no language on a menu warning: the menu is one language already.
        const warnings = (data.warnings ?? []).map(warning => ({ ...warning, language: null }));

        return { ...data, warnings };
    }
}

export const UpdateMenuGateway = GatewayAbstraction.createImplementation({
    implementation: UpdateMenuGatewayImpl,
    dependencies: [MainGraphQLClient]
});
