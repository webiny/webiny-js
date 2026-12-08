import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { UpdateUserGateway as GatewayAbstraction } from "./abstractions/index.js";
import { type IUpdateUserGatewayParams } from "./abstractions/index.js";
import { type IUpdateUserGatewayResult } from "./abstractions/index.js";

const UPDATE_USER = /* GraphQL */ `
    mutation UpdateUser($id: ID!, $data: AdminUsersUpdateInput!) {
        adminUsers {
            user: updateUser(id: $id, data: $data) {
                data {
                    id
                    email
                    firstName
                    lastName
                    avatar
                    external
                    roles {
                        id
                        slug
                        name
                    }
                    teams {
                        id
                        slug
                        name
                    }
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

type UpdateUserResponse = {
    adminUsers: {
        user:
            | { data: IUpdateUserGatewayResult; error: null }
            | { data: null; error: { code: string; message: string; data: any } | null };
    };
};

class UpdateUserGraphQLGateway implements GatewayAbstraction.Interface {
    constructor(private readonly client: MainGraphQLClient.Interface) {}

    async execute(params: IUpdateUserGatewayParams): GatewayAbstraction.Return {
        const { data: user } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<UpdateUserResponse>({
                query: UPDATE_USER,
                variables: { id: params.id, data: params.data }
            });
            return response.adminUsers.user;
        });

        if (!user) {
            throw new GatewayError({ message: "Could not update user." });
        }

        return user;
    }
}

export const UpdateUserGateway = GatewayAbstraction.createImplementation({
    implementation: UpdateUserGraphQLGateway,
    dependencies: [MainGraphQLClient]
});
