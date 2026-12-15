import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelopeError } from "@webiny/app/features/graphqlClient/index.js";
import type { MenuBuildStatus } from "~/admin/domain/MenuBuildStatus.js";
import type { MenuCopiesData } from "~/admin/domain/MenuCopyItem.js";
import type { MenuDetails } from "~/admin/domain/MenuDetails.js";
import { GET_MENU_SELECTION } from "~/admin/features/GetMenu/getMenuSelection.js";
import { GET_MENU_COPIES_SELECTION } from "~/admin/features/GetMenuCopies/getMenuCopiesSelection.js";
import { GET_MENU_BUILD_STATUS_SELECTION } from "~/admin/features/GetMenuBuildStatus/getMenuBuildStatusSelection.js";
import { LoadMenuEditorGateway as GatewayAbstraction } from "./abstractions/index.js";

const LOAD_MENU_EDITOR = /* GraphQL */ `
    query LoadMenuEditor($menuId: ID!, $revision: String) {
        navigationMenus {
            getMenu(menuId: $menuId, revision: $revision) {
                ${GET_MENU_SELECTION}
            }
            getMenuCopies(menuId: $menuId) {
                ${GET_MENU_COPIES_SELECTION}
            }
            getMenuBuildStatus(menuId: $menuId) {
                ${GET_MENU_BUILD_STATUS_SELECTION}
            }
        }
    }
`;

interface Envelope<TData> {
    data: TData | null;
    error: GraphQLResponseEnvelopeError | null;
}

interface LoadMenuEditorNavigationMenus {
    getMenu: Envelope<MenuDetails>;
    getMenuCopies: Envelope<MenuCopiesData>;
    getMenuBuildStatus: Envelope<MenuBuildStatus>;
}

interface LoadMenuEditorResponse {
    navigationMenus: LoadMenuEditorNavigationMenus;
}

class LoadMenuEditorGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private readonly client: MainGraphQLClient.Interface) {}

    async execute(menuId: string, revision: string): GatewayAbstraction.Return {
        const { data: fields } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<LoadMenuEditorResponse>({
                query: LOAD_MENU_EDITOR,
                variables: { menuId, revision }
            });
            return { data: response.navigationMenus };
        });

        // Each field answers with its own envelope; the first error, in this order, fails the load.
        const { data: menu } = await unwrapGraphQLResponse(async () => fields.getMenu);
        const { data: copies } = await unwrapGraphQLResponse(async () => fields.getMenuCopies);
        const { data: buildStatus } = await unwrapGraphQLResponse(
            async () => fields.getMenuBuildStatus
        );

        return { menu, copies, buildStatus };
    }
}

export const LoadMenuEditorGateway = GatewayAbstraction.createImplementation({
    implementation: LoadMenuEditorGatewayImpl,
    dependencies: [MainGraphQLClient]
});
