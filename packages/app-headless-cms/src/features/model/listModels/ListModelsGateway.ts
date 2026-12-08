import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import { CmsGraphQLClient } from "~/features/graphQLClient/abstractions.js";
import type { CmsModel } from "~/types.js";
import type { CmsErrorResponse } from "~/types.js";
import { LIST_CONTENT_MODELS } from "~/admin/viewsGraphql.js";
import { ListModelsGateway as GatewayAbstraction } from "./abstractions.js";

interface ListModelsResponse {
    listContentModels: {
        data: CmsModel[] | null;
        error: CmsErrorResponse | null;
    };
}

class ListModelsGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private client: CmsGraphQLClient.Interface) {}

    async execute(): GatewayAbstraction.Return {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<ListModelsResponse>({
                query: LIST_CONTENT_MODELS
            });

            return response.listContentModels;
        });

        return data ?? [];
    }
}

export const ListModelsGateway = GatewayAbstraction.createImplementation({
    implementation: ListModelsGatewayImpl,
    dependencies: [CmsGraphQLClient]
});
