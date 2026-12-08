import { GatewayError } from "@webiny/app/errors/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import { CmsGraphQLClient } from "~/features/graphQLClient/abstractions.js";
import type { CmsErrorResponse } from "~/types.js";
import type { CmsModel } from "~/types.js";
import { PermanentlyDeleteEntryGateway as GatewayAbstraction } from "./abstractions.js";
import { type IPermanentlyDeleteEntryParams } from "./abstractions.js";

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

class PermanentlyDeleteEntryGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private client: CmsGraphQLClient.Interface) {}

    async execute({ model, id }: IPermanentlyDeleteEntryParams): GatewayAbstraction.Return {
        const { data: deleted } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<DeleteEntryResponse>({
                query: createMutation(model),
                variables: { revision: id, permanently: true }
            });

            return response.content;
        });

        if (!deleted) {
            throw new GatewayError({ message: "Could not permanently delete the entry." });
        }
    }
}

export const PermanentlyDeleteEntryGateway = GatewayAbstraction.createImplementation({
    implementation: PermanentlyDeleteEntryGatewayImpl,
    dependencies: [CmsGraphQLClient]
});
