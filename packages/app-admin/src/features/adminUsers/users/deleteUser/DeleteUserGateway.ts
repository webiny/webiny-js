import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import { DeleteUserGateway as GatewayAbstraction } from "./abstractions/index.js";
import { type IDeleteUserGatewayParams } from "./abstractions/index.js";

const DELETE_USER = /* GraphQL */ `
    mutation DeleteUser($id: ID!) {
        adminUsers {
            deleteUser(id: $id) {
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

type DeleteUserResponse = {
    adminUsers: {
        deleteUser:
            | { data: boolean; error: null }
            | { data: null; error: { code: string; message: string; data: any } | null };
    };
};

class DeleteUserGraphQLGateway implements GatewayAbstraction.Interface {
    constructor(private readonly client: MainGraphQLClient.Interface) {}

    async execute(params: IDeleteUserGatewayParams): GatewayAbstraction.Return {
        const { data: result } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<DeleteUserResponse>({
                query: DELETE_USER,
                variables: { id: params.id }
            });
            return response.adminUsers.deleteUser;
        });

        return result === true;
    }
}

export const DeleteUserGateway = GatewayAbstraction.createImplementation({
    implementation: DeleteUserGraphQLGateway,
    dependencies: [MainGraphQLClient]
});
