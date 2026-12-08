import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import { CmsGraphQLClient } from "~/features/graphQLClient/abstractions.js";
import type { CmsErrorResponse } from "~/types.js";
import type { CmsModel } from "~/types.js";
import { MoveEntryGateway as GatewayAbstraction } from "./abstractions.js";
import { type IMoveEntryParams } from "./abstractions.js";

function createMoveMutation(model: CmsModel) {
    return /* GraphQL */ `
        mutation CmsMove${model.singularApiName}($revision: ID!, $folderId: ID!) {
            content: move${model.singularApiName}(revision: $revision, folderId: $folderId) {
                data
                error {
                    message
                    code
                    data
                }
            }
        }
    `;
}

interface MoveEntryResponse {
    content: {
        data: boolean | null;
        error: CmsErrorResponse | null;
    };
}

class MoveEntryGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private client: CmsGraphQLClient.Interface) {}

    async execute({ model, id, folderId }: IMoveEntryParams): GatewayAbstraction.Return {
        const mutation = createMoveMutation(model);

        await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<MoveEntryResponse>({
                query: mutation,
                variables: { revision: id, folderId }
            });

            return response.content;
        });
    }
}

export const MoveEntryGateway = GatewayAbstraction.createImplementation({
    implementation: MoveEntryGatewayImpl,
    dependencies: [CmsGraphQLClient]
});
