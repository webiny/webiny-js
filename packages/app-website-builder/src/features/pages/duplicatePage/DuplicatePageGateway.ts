import { DuplicatePageGateway as GatewayAbstraction } from "./abstractions.js";
import type { PageGatewayDto } from "~/features/pages/getPage/PageGatewayDto.js";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import { getPageGraphQLFields } from "~/features/pages/shared/pageGraphQLFields.js";

const DUPLICATE_PAGE = /* GraphQL */ `
    mutation DuplicatePage($id: ID!) {
        websiteBuilder {
            duplicatePage(id: $id) {
                data {
                    ${getPageGraphQLFields(["properties", "metadata"]).join("\n")}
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

type DuplicatePageResponse = {
    websiteBuilder: {
        duplicatePage: {
            data: PageGatewayDto | null;
            error: { code: string; message: string; data: any } | null;
        };
    };
};

class DuplicatePageGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async execute(id: string): GatewayAbstraction.Return {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<DuplicatePageResponse>({
                query: DUPLICATE_PAGE,
                variables: { id }
            });

            return response.websiteBuilder.duplicatePage;
        });
        return data;
    }
}

export const DuplicatePageGateway = GatewayAbstraction.createImplementation({
    implementation: DuplicatePageGatewayImpl,
    dependencies: [MainGraphQLClient]
});
