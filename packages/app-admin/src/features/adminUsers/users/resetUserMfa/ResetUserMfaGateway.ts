import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import { ResetUserMfaGateway as GatewayAbstraction } from "./abstractions/index.js";
import { type IResetUserMfaGatewayParams } from "./abstractions/index.js";

const RESET_USER_MFA = /* GraphQL */ `
    mutation ResetUserMfa($id: ID!) {
        adminUsers {
            resetUserMfa(id: $id) {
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

type ResetUserMfaResponse = {
    adminUsers: {
        resetUserMfa:
            | { data: boolean; error: null }
            | { data: null; error: { code: string; message: string; data: any } | null };
    };
};

class ResetUserMfaGraphQLGateway implements GatewayAbstraction.Interface {
    constructor(private readonly client: MainGraphQLClient.Interface) {}

    async execute(params: IResetUserMfaGatewayParams): GatewayAbstraction.Return {
        const { data: result } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<ResetUserMfaResponse>({
                query: RESET_USER_MFA,
                variables: { id: params.id }
            });
            return response.adminUsers.resetUserMfa;
        });

        return result === true;
    }
}

export const ResetUserMfaGateway = GatewayAbstraction.createImplementation({
    implementation: ResetUserMfaGraphQLGateway,
    dependencies: [MainGraphQLClient]
});
