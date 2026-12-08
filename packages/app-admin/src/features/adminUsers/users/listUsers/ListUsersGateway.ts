import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import { ListUsersGateway as GatewayAbstraction } from "./abstractions/index.js";
import { type IListUsersGatewayResult } from "./abstractions/index.js";

const LIST_USERS = /* GraphQL */ `
    query ListUsers {
        adminUsers {
            users: listUsers {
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

type ListUsersResponse = {
    adminUsers: {
        users: {
            data: IListUsersGatewayResult[] | null;
            error: { code: string; message: string; data: any } | null;
        };
    };
};

class ListUsersGraphQLGateway implements GatewayAbstraction.Interface {
    constructor(private readonly client: MainGraphQLClient.Interface) {}

    async execute(): GatewayAbstraction.Return {
        const { data: users } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<ListUsersResponse>({
                query: LIST_USERS
            });
            return response.adminUsers.users;
        });

        return users ?? [];
    }
}

export const ListUsersGateway = GatewayAbstraction.createImplementation({
    implementation: ListUsersGraphQLGateway,
    dependencies: [MainGraphQLClient]
});
