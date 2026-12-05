import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import {
    NavigationMenuGatewayError,
    TRANSPORT_ERROR_CODE
} from "~/admin/domain/NavigationMenuGatewayError.js";
import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import type { ListNodePreview } from "~/admin/domain/ListNodePreview.js";
import { PreviewListNodesGateway as GatewayAbstraction } from "./abstractions.js";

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

interface PreviewListNodesErrorEnvelope {
    code: string | null;
    message: string | null;
    data: Record<string, unknown> | null;
}

interface PreviewListNodesEnvelope {
    data: ListNodePreview[] | null;
    error: PreviewListNodesErrorEnvelope | null;
}

interface PreviewListNodesNavigationMenus {
    previewListNodes: PreviewListNodesEnvelope;
}

interface PreviewListNodesResponse {
    navigationMenus: PreviewListNodesNavigationMenus;
}

class PreviewListNodesGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private readonly client: MainGraphQLClient.Interface) {}

    async execute(menuId: string, nodes: EditorNode[]): Promise<ListNodePreview[]> {
        if (nodes.length === 0) {
            return [];
        }

        let envelope: PreviewListNodesEnvelope;
        try {
            const response = await this.client.execute<PreviewListNodesResponse>({
                query: PREVIEW_LIST_NODES,
                variables: { input: { menuId, nodes } }
            });
            envelope = response.navigationMenus.previewListNodes;
        } catch (e) {
            throw new NavigationMenuGatewayError({
                code: TRANSPORT_ERROR_CODE,
                message: e instanceof Error ? e.message : "Could not preview the list nodes.",
                data: null
            });
        }

        if (envelope.error || envelope.data === null) {
            throw new NavigationMenuGatewayError({
                code: envelope.error?.code || TRANSPORT_ERROR_CODE,
                message: envelope.error?.message || "Could not preview the list nodes.",
                data: envelope.error?.data ?? null
            });
        }

        return envelope.data;
    }
}

export const PreviewListNodesGateway = GatewayAbstraction.createImplementation({
    implementation: PreviewListNodesGatewayImpl,
    dependencies: [MainGraphQLClient]
});
