import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { CreateUserGateway as GatewayAbstraction } from "./abstractions/index.js";
import { type ICreateUserGatewayParams } from "./abstractions/index.js";
import { type ICreateUserGatewayResult } from "./abstractions/index.js";

const CREATE_USER = /* GraphQL */ `
    mutation CreateUser($data: AdminUsersCreateInput!) {
        adminUsers {
            user: createUser(data: $data) {
                data {
                    id
                    email
                    firstName
                    lastName
                    avatar
                    createdOn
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

type CreateUserResponse = {
    adminUsers: {
        user:
            | { data: ICreateUserGatewayResult; error: null }
            | { data: null; error: { code: string; message: string; data: any } | null };
    };
};

class CreateUserGraphQLGateway implements GatewayAbstraction.Interface {
    constructor(private readonly client: MainGraphQLClient.Interface) {}

    async execute(params: ICreateUserGatewayParams): GatewayAbstraction.Return {
        const { data: user } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<CreateUserResponse>({
                query: CREATE_USER,
                variables: { data: params.data }
            });
            return response.adminUsers.user;
        });

        if (!user) {
            throw new GatewayError({ message: "Could not create user." });
        }

        return user;
    }
}

export const CreateUserGateway = GatewayAbstraction.createImplementation({
    implementation: CreateUserGraphQLGateway,
    dependencies: [MainGraphQLClient]
});
