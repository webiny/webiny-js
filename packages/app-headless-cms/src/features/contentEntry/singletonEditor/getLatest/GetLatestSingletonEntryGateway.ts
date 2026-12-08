import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import { CmsGraphQLClient } from "~/features/graphQLClient/abstractions.js";
import type { CmsContentEntry } from "~/types.js";
import type { CmsErrorResponse } from "~/types.js";
import type { CmsModel } from "~/types.js";
import { EntryGraphQLFields } from "../../abstractions.js";
import { GetLatestSingletonEntryGateway as GatewayAbstraction } from "./gatewayAbstractions.js";

interface GetLatestSingletonEntryResponse {
    content: {
        data: CmsContentEntry | null;
        error: CmsErrorResponse | null;
    };
}

function createQuery(model: CmsModel, fields: EntryGraphQLFields.Interface) {
    return /* GraphQL */ `
        query CmsEntryGetLatestSingleton${model.singularApiName} {
            content: get${model.singularApiName}Latest {
                data {
                    ${fields.getSystemFields(model)}
                    ${fields.getValuesBlock(model)}
                }
                error { message code data }
            }
        }
    `;
}

class GetLatestSingletonEntryGatewayImpl implements GatewayAbstraction.Interface {
    constructor(
        private client: CmsGraphQLClient.Interface,
        private fields: EntryGraphQLFields.Interface
    ) {}

    async execute(model: CmsModel): GatewayAbstraction.Return {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<GetLatestSingletonEntryResponse>({
                query: createQuery(model, this.fields)
            });

            return response.content;
        });
        return data;
    }
}

export const GetLatestSingletonEntryGateway = GatewayAbstraction.createImplementation({
    implementation: GetLatestSingletonEntryGatewayImpl,
    dependencies: [CmsGraphQLClient, EntryGraphQLFields]
});
