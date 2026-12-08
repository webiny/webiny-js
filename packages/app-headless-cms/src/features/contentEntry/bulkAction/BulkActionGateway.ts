import { GatewayError } from "@webiny/app/errors/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import { CmsGraphQLClient } from "~/features/graphQLClient/abstractions.js";
import type { CmsErrorResponse } from "~/types.js";
import type { CmsModel } from "~/types.js";
import { BulkActionGateway as GatewayAbstraction } from "./abstractions.js";
import { type IBulkActionParams } from "./abstractions.js";
import { type IBulkActionResult } from "./abstractions.js";

interface BulkActionResponse {
    content: {
        data: IBulkActionResult | null;
        error: CmsErrorResponse | null;
    };
}

function createMutation(model: CmsModel) {
    return /* GraphQL */ `
        mutation CmsBulkAction${model.singularApiName}($action: BulkAction${model.singularApiName}Name!, $where: ${model.singularApiName}ListWhereInput, $search: String, $data: JSON) {
            content: bulkAction${model.singularApiName}(action: $action, where: $where, search: $search, data: $data) {
                data {
                    id
                }
                error {
                    message
                    code
                    data
                }
            }
        }`;
}

class BulkActionGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private client: CmsGraphQLClient.Interface) {}

    async execute({
        model,
        action,
        where,
        search,
        data
    }: IBulkActionParams): GatewayAbstraction.Return {
        const { data: result } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<BulkActionResponse>({
                query: createMutation(model),
                variables: { action, where, search, data }
            });

            return response.content;
        });

        if (!result) {
            throw new GatewayError({ message: "Bulk action failed." });
        }

        return result;
    }
}

export const BulkActionGateway = GatewayAbstraction.createImplementation({
    implementation: BulkActionGatewayImpl,
    dependencies: [CmsGraphQLClient]
});
