import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient";
import { GatewayError } from "@webiny/app/errors/index.js";
import { type LayoutPreviewPage } from "./abstractions.js";
import { LayoutPreviewPagesGateway as GatewayAbstraction } from "./abstractions.js";

// Without `raw`, the page is delivered composed: with its global components and overrides merged.
const GET_PAGE = /* GraphQL */ `
    query GetLayoutPreviewPage($id: ID!) {
        websiteBuilder {
            getPageById(id: $id) {
                data {
                    id
                    properties
                    elements
                    bindings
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

type GetPageResponse = {
    websiteBuilder: {
        getPageById:
            | { data: Partial<LayoutPreviewPage> & { id: string }; error: null }
            | { data: null; error: { code: string; message: string; data: any } };
    };
};

class LayoutPreviewPagesGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async getPage(id: string) {
        const response = await this.client.execute<GetPageResponse>({
            query: GET_PAGE,
            variables: { id }
        });

        const envelope = response.websiteBuilder.getPageById;
        if (envelope.error) {
            throw new GatewayError({
                message: envelope.error.message || `Could not load page "${id}".`,
                code: envelope.error.code,
                data: envelope.error.data
            });
        }
        if (!envelope.data) {
            return null;
        }

        const page = envelope.data;
        return {
            id: page.id,
            properties: page.properties ?? {},
            elements: page.elements ?? {},
            bindings: page.bindings ?? {}
        };
    }
}

export const LayoutPreviewPagesGateway = GatewayAbstraction.createImplementation({
    implementation: LayoutPreviewPagesGatewayImpl,
    dependencies: [MainGraphQLClient]
});
