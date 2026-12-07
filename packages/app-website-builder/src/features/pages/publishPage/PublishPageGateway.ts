import { PublishPageGateway as GatewayAbstraction } from "./abstractions.js";
import type { PageGatewayDto } from "~/features/pages/getPage/PageGatewayDto.js";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import { getPageGraphQLFields } from "~/features/pages/shared/pageGraphQLFields.js";

const PUBLISH_PAGE = /* GraphQL */ `
    mutation PublishPage($id: ID!) {
        websiteBuilder {
            publishPage(id: $id) {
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

type PublishPageResponse = {
    websiteBuilder: {
        publishPage: {
            data: PageGatewayDto | null;
            error: { code: string; message: string; data: any } | null;
        };
    };
};

class PublishPageGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async execute(id: string): GatewayAbstraction.Return {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<PublishPageResponse>({
                query: PUBLISH_PAGE,
                variables: { id }
            });

            return response.websiteBuilder.publishPage;
        });
        return data;
    }
}

export const PublishPageGateway = GatewayAbstraction.createImplementation({
    implementation: PublishPageGatewayImpl,
    dependencies: [MainGraphQLClient]
});
