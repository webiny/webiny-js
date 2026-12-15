import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelopeError } from "@webiny/app/features/graphqlClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { DeleteMenuRevisionGateway as GatewayAbstraction } from "./abstractions/index.js";

const DELETE_MENU_REVISION = /* GraphQL */ `
    mutation DeleteMenuRevision($revisionId: ID!) {
        navigationMenus {
            deleteMenuRevision(revisionId: $revisionId) {
                data
                error {
                    code
                    message
                    data
                }
            }
        }
    }
`;

interface DeleteMenuRevisionEnvelope {
    data: boolean | null;
    error: GraphQLResponseEnvelopeError | null;
}

interface DeleteMenuRevisionNavigationMenus {
    deleteMenuRevision: DeleteMenuRevisionEnvelope;
}

interface DeleteMenuRevisionResponse {
    navigationMenus: DeleteMenuRevisionNavigationMenus;
}

class DeleteMenuRevisionGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private readonly client: MainGraphQLClient.Interface) {}

    async execute(revisionId: string): GatewayAbstraction.Return {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<DeleteMenuRevisionResponse>({
                query: DELETE_MENU_REVISION,
                variables: { revisionId }
            });
            return response.navigationMenus.deleteMenuRevision;
        });

        if (data === null) {
            throw new GatewayError({ message: "Could not delete the revision." });
        }

        return data;
    }
}

export const DeleteMenuRevisionGateway = GatewayAbstraction.createImplementation({
    implementation: DeleteMenuRevisionGatewayImpl,
    dependencies: [MainGraphQLClient]
});
