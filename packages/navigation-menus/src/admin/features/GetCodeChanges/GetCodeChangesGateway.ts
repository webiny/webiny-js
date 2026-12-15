import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelopeError } from "@webiny/app/features/graphqlClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import type { CodeChanges } from "~/admin/domain/settings/CodeChanges.js";
import { GetCodeChangesGateway as GatewayAbstraction } from "./abstractions/index.js";

const GET_CODE_CHANGES = /* GraphQL */ `
    query GetCodeChanges {
        navigationMenus {
            getCodeChanges {
                data {
                    builtMenus
                    outdatedMenus
                    changes {
                        part
                        names
                    }
                    truncated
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

interface GetCodeChangesEnvelope {
    data: CodeChanges | null;
    error: GraphQLResponseEnvelopeError | null;
}

interface GetCodeChangesNavigationMenus {
    getCodeChanges: GetCodeChangesEnvelope;
}

interface GetCodeChangesResponse {
    navigationMenus: GetCodeChangesNavigationMenus;
}

class GetCodeChangesGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private readonly client: MainGraphQLClient.Interface) {}

    async execute(): GatewayAbstraction.Return {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<GetCodeChangesResponse>({
                query: GET_CODE_CHANGES
            });
            return response.navigationMenus.getCodeChanges;
        });

        if (!data) {
            throw new GatewayError({ message: "Could not read the code changes." });
        }

        return data;
    }
}

export const GetCodeChangesGateway = GatewayAbstraction.createImplementation({
    implementation: GetCodeChangesGatewayImpl,
    dependencies: [MainGraphQLClient]
});
