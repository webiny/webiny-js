import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelopeError } from "@webiny/app/features/graphqlClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import type { MenuCopyPreview } from "~/admin/domain/MenuCopyPreview.js";
import { PreviewMenuCopyGateway as GatewayAbstraction } from "./abstractions/index.js";

const PREVIEW_MENU_COPY = /* GraphQL */ `
    query PreviewMenuCopy($menuId: ID!, $language: String!) {
        navigationMenus {
            previewMenuCopy(menuId: $menuId, language: $language) {
                data {
                    nodes
                    mapped
                    missingTranslation
                    needsTranslation
                    languageTaken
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

interface PreviewMenuCopyEnvelope {
    data: MenuCopyPreview | null;
    error: GraphQLResponseEnvelopeError | null;
}

interface PreviewMenuCopyNavigationMenus {
    previewMenuCopy: PreviewMenuCopyEnvelope;
}

interface PreviewMenuCopyResponse {
    navigationMenus: PreviewMenuCopyNavigationMenus;
}

class PreviewMenuCopyGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private readonly client: MainGraphQLClient.Interface) {}

    async execute(menuId: string, language: string): GatewayAbstraction.Return {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<PreviewMenuCopyResponse>({
                query: PREVIEW_MENU_COPY,
                variables: { menuId, language }
            });
            return response.navigationMenus.previewMenuCopy;
        });

        if (!data) {
            throw new GatewayError({ message: "Could not preview the language copy." });
        }

        return data;
    }
}

export const PreviewMenuCopyGateway = GatewayAbstraction.createImplementation({
    implementation: PreviewMenuCopyGatewayImpl,
    dependencies: [MainGraphQLClient]
});
