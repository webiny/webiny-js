import { GetCurrentUserGateway as GatewayAbstraction } from "./abstractions/index.js";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";

const GET_CURRENT_USER = /* GraphQL */ `
    query GetCurrentUser {
        adminUsers {
            user: getCurrentUser {
                data {
                    id
                    email
                    firstName
                    lastName
                    avatar
                    external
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

type GetCurrentUserResponse = {
    adminUsers: {
        user:
            | { data: GatewayAbstraction.Result; error: null }
            | { data: null; error: { code: string; message: string; data: any } | null };
    };
};

class GetCurrentUserGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private readonly client: MainGraphQLClient.Interface) {}

    async execute(): GatewayAbstraction.Return {
        const { data: user } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<GetCurrentUserResponse>({
                query: GET_CURRENT_USER
            });
            return response.adminUsers.user;
        });

        if (!user) {
            throw new GatewayError({ message: "Could not fetch current user." });
        }

        return user;
    }
}

export const GetCurrentUserGateway = GatewayAbstraction.createImplementation({
    implementation: GetCurrentUserGatewayImpl,
    dependencies: [MainGraphQLClient]
});
