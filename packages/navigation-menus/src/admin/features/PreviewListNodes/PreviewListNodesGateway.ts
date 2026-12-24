import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelopeError } from "@webiny/app/features/graphqlClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import type { ListNodePreview } from "~/admin/domain/ListNodePreview.js";
import { PreviewListNodesGateway as GatewayAbstraction } from "./abstractions/index.js";

const PREVIEW_LIST_NODES = /* GraphQL */ `
    query PreviewListNodes($input: NavigationListNodesPreviewInput!) {
        navigationMenus {
            previewListNodes(input: $input) {
                data {
                    nodeId
                    nodes {
                        key
                        title
                        url
                        reason
                    }
                    totalCount
                    queryError {
                        code
                        field
                        area
                        message
                    }
                    issues {
                        path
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

interface PreviewListNodesEnvelope {
    data: ListNodePreview[] | null;
    error: GraphQLResponseEnvelopeError | null;
}

interface PreviewListNodesNavigationMenus {
    previewListNodes: PreviewListNodesEnvelope;
}

interface PreviewListNodesResponse {
    navigationMenus: PreviewListNodesNavigationMenus;
}

class PreviewListNodesGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private readonly client: MainGraphQLClient.Interface) {}

    async execute(menuId: string, nodes: EditorNode[]): GatewayAbstraction.Return {
        if (nodes.length === 0) {
            return [];
        }

        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<PreviewListNodesResponse>({
                query: PREVIEW_LIST_NODES,
                variables: { input: { menuId, nodes } }
            });
            return response.navigationMenus.previewListNodes;
        });

        if (data === null) {
            throw new GatewayError({ message: "Could not preview the list nodes." });
        }

        return data;
    }
}

export const PreviewListNodesGateway = GatewayAbstraction.createImplementation({
    implementation: PreviewListNodesGatewayImpl,
    dependencies: [MainGraphQLClient]
});
