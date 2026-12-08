import { ListLanguagesGateway as GatewayAbstraction } from "./abstractions.js";
import { type LanguageDto } from "./abstractions.js";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";

const LIST_LANGUAGES = /* GraphQL */ `
    query ListLanguages {
        languages {
            listLanguages {
                data {
                    id
                    code
                    name
                    direction
                    isDefault
                    enabled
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

type ListLanguagesResponse = {
    languages: {
        listLanguages: {
            data: LanguageDto[] | null;
            error: { code: string; message: string; data?: unknown } | null;
        };
    };
};

class ListLanguagesGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async execute(): GatewayAbstraction.Return {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<ListLanguagesResponse>({
                query: LIST_LANGUAGES
            });

            const { data, error } = response.languages.listLanguages;
            return { data: data || [], error };
        });
        return data;
    }
}

export const ListLanguagesGateway = GatewayAbstraction.createImplementation({
    implementation: ListLanguagesGatewayImpl,
    dependencies: [MainGraphQLClient]
});
