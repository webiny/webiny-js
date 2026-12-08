import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { LinkUserGateway as GatewayAbstraction } from "./abstractions/index.js";
import { type ILinkUserGatewayParams } from "./abstractions/index.js";
import { type ILinkUserGatewayResult } from "./abstractions/index.js";

const LINK_USER = /* GraphQL */ `
    mutation LinkUser($data: AdminUsersLinkInput!) {
        adminUsers {
            user: linkUser(data: $data) {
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

type LinkUserResponse = {
    adminUsers: {
        user:
            | { data: ILinkUserGatewayResult; error: null }
            | { data: null; error: { code: string; message: string; data: any } | null };
    };
};

class LinkUserGraphQLGateway implements GatewayAbstraction.Interface {
    constructor(private readonly client: MainGraphQLClient.Interface) {}

    async execute(params: ILinkUserGatewayParams): GatewayAbstraction.Return {
        const { data: user } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<LinkUserResponse>({
                query: LINK_USER,
                variables: { data: params.data }
            });
            return response.adminUsers.user;
        });

        if (!user) {
            throw new GatewayError({ message: "Could not link user." });
        }

        return user;
    }
}

export const LinkUserGateway = GatewayAbstraction.createImplementation({
    implementation: LinkUserGraphQLGateway,
    dependencies: [MainGraphQLClient]
});
