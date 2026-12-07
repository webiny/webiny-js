import { TranslatePageGateway as GatewayAbstraction } from "./abstractions.js";
import type { TranslatedPageDto } from "./abstractions.js";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";

const TRANSLATE_PAGE = /* GraphQL */ `
    mutation TranslatePage($pageId: ID!, $languageCode: String!, $folderId: ID!) {
        websiteBuilder {
            translatePage(pageId: $pageId, languageCode: $languageCode, folderId: $folderId) {
                data {
                    id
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

type TranslatePageResponse = {
    websiteBuilder: {
        translatePage: {
            data: TranslatedPageDto | null;
            error: { code: string; message: string; data: any } | null;
        };
    };
};

class TranslatePageGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async execute(params: GatewayAbstraction.Params): GatewayAbstraction.Return {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<TranslatePageResponse>({
                query: TRANSLATE_PAGE,
                variables: {
                    pageId: params.pageId,
                    languageCode: params.languageCode,
                    folderId: params.folderId
                }
            });

            return response.websiteBuilder.translatePage;
        });

        if (!data) {
            throw new GatewayError({ message: "Could not translate page." });
        }

        return { id: data.id };
    }
}

export const TranslatePageGateway = GatewayAbstraction.createImplementation({
    implementation: TranslatePageGatewayImpl,
    dependencies: [MainGraphQLClient]
});
