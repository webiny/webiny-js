import { UnpublishPageGateway as GatewayAbstraction } from "./abstractions.js";
import type { PageGatewayDto } from "~/features/pages/getPage/PageGatewayDto.js";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import { getPageGraphQLFields } from "~/features/pages/shared/pageGraphQLFields.js";

const UNPUBLISH_PAGE = /* GraphQL */ `
    mutation UnpublishPage($id: ID!) {
        websiteBuilder {
            unpublishPage(id: $id) {
                data {
                    ${getPageGraphQLFields(["properties", "metadata", "bindings", "elements", "extensions"]).join("\n")}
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

type UnpublishPageResponse = {
    websiteBuilder: {
        unpublishPage: {
            data: PageGatewayDto | null;
            error: { code: string; message: string; data: any } | null;
        };
    };
};

class UnpublishPageGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async execute(id: string): GatewayAbstraction.Return {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<UnpublishPageResponse>({
                query: UNPUBLISH_PAGE,
                variables: { id }
            });

            return response.websiteBuilder.unpublishPage;
        });
        return data;
    }
}

export const UnpublishPageGateway = GatewayAbstraction.createImplementation({
    implementation: UnpublishPageGatewayImpl,
    dependencies: [MainGraphQLClient]
});
