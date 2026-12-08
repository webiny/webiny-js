import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { CheckEmailGateway as GatewayAbstraction } from "./abstractions/index.js";
import { type EmailStatus } from "./abstractions/index.js";

const CHECK_EMAIL = /* GraphQL */ `
    query CheckEmail($email: String!) {
        adminUsers {
            checkEmail(email: $email) {
                data {
                    status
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

type CheckEmailResponse = {
    adminUsers: {
        checkEmail:
            | { data: { status: EmailStatus }; error: null }
            | { data: null; error: { code: string; message: string; data: any } | null };
    };
};

class CheckEmailGraphQLGateway implements GatewayAbstraction.Interface {
    constructor(private readonly client: MainGraphQLClient.Interface) {}

    async execute(email: string): GatewayAbstraction.Return {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<CheckEmailResponse>({
                query: CHECK_EMAIL,
                variables: { email }
            });
            return response.adminUsers.checkEmail;
        });

        if (!data) {
            throw new GatewayError({ message: "Could not check the email." });
        }

        return data.status;
    }
}

export const CheckEmailGateway = GatewayAbstraction.createImplementation({
    implementation: CheckEmailGraphQLGateway,
    dependencies: [MainGraphQLClient]
});
