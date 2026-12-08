import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import { GetUserGateway as GatewayAbstraction } from "./abstractions/index.js";
import { type IGetUserGatewayParams } from "./abstractions/index.js";
import { type IGetUserGatewayResult } from "./abstractions/index.js";

const GET_USER = /* GraphQL */ `
    query GetUser($id: ID!) {
        adminUsers {
            user: getUser(where: { id: $id }) {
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

type GetUserResponse = {
    adminUsers: {
        user:
            | { data: IGetUserGatewayResult; error: null }
            | { data: null; error: { code: string; message: string; data: any } | null };
    };
};

class GetUserGraphQLGateway implements GatewayAbstraction.Interface {
    constructor(private readonly client: MainGraphQLClient.Interface) {}

    async execute(params: IGetUserGatewayParams): GatewayAbstraction.Return {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<GetUserResponse>({
                query: GET_USER,
                variables: { id: params.id }
            });
            return response.adminUsers.user;
        });
        return data;
    }
}

export const GetUserGateway = GatewayAbstraction.createImplementation({
    implementation: GetUserGraphQLGateway,
    dependencies: [MainGraphQLClient]
});
