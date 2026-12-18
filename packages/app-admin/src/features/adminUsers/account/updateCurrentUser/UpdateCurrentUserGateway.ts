import { UpdateCurrentUserGateway as GatewayAbstraction } from "./abstractions/index.js";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";

const UPDATE_CURRENT_USER = /* GraphQL */ `
    mutation UpdateCurrentUser($data: AdminUsersCurrentUserInput!) {
        adminUsers {
            updateCurrentUser(data: $data) {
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

type UpdateCurrentUserResponse = {
    adminUsers: {
        updateCurrentUser:
            | { data: GatewayAbstraction.Result; error: null }
            | { data: null; error: { code: string; message: string; data: any } | null };
    };
};

class UpdateCurrentUserGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private readonly client: MainGraphQLClient.Interface) {}

    async execute(params: GatewayAbstraction.Params): GatewayAbstraction.Return {
        const { data: user } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<UpdateCurrentUserResponse>({
                query: UPDATE_CURRENT_USER,
                variables: { data: params }
            });
            return response.adminUsers.updateCurrentUser;
        });

        if (!user) {
            throw new GatewayError({ message: "Could not update current user." });
        }

        return user;
    }
}

export const UpdateCurrentUserGateway = GatewayAbstraction.createImplementation({
    implementation: UpdateCurrentUserGatewayImpl,
    dependencies: [MainGraphQLClient]
});
