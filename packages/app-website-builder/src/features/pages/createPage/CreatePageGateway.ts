import { CreatePageGateway as GatewayAbstraction } from "./abstractions.js";
import type { PageDto } from "./PageDto.js";
import type { PageGqlDto } from "./PageGqlDto.js";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { getPageGraphQLFields } from "~/features/pages/shared/pageGraphQLFields.js";

const CREATE_PAGE = /* GraphQL */ `
    mutation CreatePage($data: WbPageCreateInput!) {
        websiteBuilder {
            createPage(data: $data) {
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

type CreatePageResponse = {
    websiteBuilder: {
        createPage: {
            data: PageGqlDto | null;
            error: { code: string; message: string; data: any } | null;
        };
    };
};

class CreatePageGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async execute(page: PageDto): GatewayAbstraction.Return {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<CreatePageResponse>({
                query: CREATE_PAGE,
                variables: { data: { ...page } }
            });

            return response.websiteBuilder.createPage;
        });

        if (!data) {
            throw new GatewayError({ message: "Could not create page." });
        }

        return data;
    }
}

export const CreatePageGateway = GatewayAbstraction.createImplementation({
    implementation: CreatePageGatewayImpl,
    dependencies: [MainGraphQLClient]
});
