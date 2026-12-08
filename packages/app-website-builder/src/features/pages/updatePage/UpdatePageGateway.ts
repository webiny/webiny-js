import { UpdatePageGateway as GatewayAbstraction } from "./abstractions.js";
import type { PageDto } from "./PageDto.js";
import type { PageGqlDto } from "./PageGqlDto.js";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import { getPageGraphQLFields } from "~/features/pages/shared/pageGraphQLFields.js";
import { PAGE_LAYOUT_GRAPHQL_FIELDS } from "~/features/pages/shared/pageGraphQLFields.js";

const UPDATE_PAGE = /* GraphQL */ `
    mutation UpdatePage($id: ID!, $data: WbPageUpdateInput!) {
        websiteBuilder {
            updatePage(id: $id, data: $data) {
                data {
                    ${getPageGraphQLFields(["properties", "metadata", "bindings", "elements", "extensions", PAGE_LAYOUT_GRAPHQL_FIELDS]).join("\n")}
                }
                error {
                    code
                    data
                    message
                }
            }
        }
    }
`;

type UpdatePageResponse = {
    websiteBuilder: {
        updatePage: {
            data: PageGqlDto | null;
            error: { code: string; message: string; data: any } | null;
        };
    };
};

class UpdatePageGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async execute(page: PageDto): GatewayAbstraction.Return {
        const { id, properties, metadata, elements, bindings, extensions } = page;

        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<UpdatePageResponse>({
                query: UPDATE_PAGE,
                variables: {
                    id,
                    data: {
                        properties,
                        metadata,
                        elements,
                        bindings,
                        extensions
                    }
                }
            });

            return response.websiteBuilder.updatePage;
        });
        return data;
    }
}

export const UpdatePageGateway = GatewayAbstraction.createImplementation({
    implementation: UpdatePageGatewayImpl,
    dependencies: [MainGraphQLClient]
});
