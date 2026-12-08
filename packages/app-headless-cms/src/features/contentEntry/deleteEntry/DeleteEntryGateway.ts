import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import { CmsGraphQLClient } from "~/features/graphQLClient/abstractions.js";
import type { CmsErrorResponse } from "~/types.js";
import type { CmsModel } from "~/types.js";
import { DeleteEntryGateway as GatewayAbstraction } from "./abstractions.js";
import { type IDeleteEntryParams } from "./abstractions.js";

interface DeleteEntryResponse {
    content: {
        data: boolean | null;
        error: CmsErrorResponse | null;
    };
}

function createMutation(model: CmsModel) {
    return /* GraphQL */ `
        mutation CmsEntriesDelete${model.singularApiName}($revision: ID!, $permanently: Boolean) {
            content: delete${model.singularApiName}(revision: $revision, options: {permanently: $permanently}) {
                data
                error { message code data }
            }
        }
    `;
}

class DeleteEntryGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private client: CmsGraphQLClient.Interface) {}

    async execute({ model, id }: IDeleteEntryParams): GatewayAbstraction.Return {
        await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<DeleteEntryResponse>({
                query: createMutation(model),
                variables: { revision: id, permanently: false }
            });

            return response.content;
        });
    }
}

export const DeleteEntryGateway = GatewayAbstraction.createImplementation({
    implementation: DeleteEntryGatewayImpl,
    dependencies: [CmsGraphQLClient]
});
