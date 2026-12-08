import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import { CmsGraphQLClient } from "~/features/graphQLClient/abstractions.js";
import type { CmsModel } from "~/types.js";
import type { CmsErrorResponse } from "~/types.js";
import { GET_CONTENT_MODEL } from "~/admin/graphql/contentModels.js";
import { GetModelGateway as GatewayAbstraction } from "./abstractions.js";
import { type IGetModelParams } from "./abstractions.js";

interface GetModelResponse {
    getContentModel: {
        data: CmsModel | null;
        error: CmsErrorResponse | null;
    };
}

class GetModelGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private client: CmsGraphQLClient.Interface) {}

    async execute({ modelId }: IGetModelParams): GatewayAbstraction.Return {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<GetModelResponse>({
                query: GET_CONTENT_MODEL,
                variables: { modelId }
            });

            return response.getContentModel;
        });
        return data;
    }
}

export const GetModelGateway = GatewayAbstraction.createImplementation({
    implementation: GetModelGatewayImpl,
    dependencies: [CmsGraphQLClient]
});
