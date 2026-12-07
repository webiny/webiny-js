import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelope } from "@webiny/app/features/graphqlClient/index.js";
import { SendTestMailGateway as GatewayAbstraction } from "./abstractions.js";

const SEND_TEST_MAIL = /* GraphQL */ `
    mutation SendTestMail($to: String!) {
        mailer {
            sendTestMail(to: $to) {
                data
                error {
                    message
                    code
                    data
                }
            }
        }
    }
`;

interface SendTestMailResponse {
    mailer: {
        sendTestMail: GraphQLResponseEnvelope<boolean | null>;
    };
}

class SendTestMailGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async execute(to: string): GatewayAbstraction.Return {
        await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<SendTestMailResponse>({
                query: SEND_TEST_MAIL,
                variables: { to }
            });
            return response.mailer.sendTestMail;
        });
    }
}

export const SendTestMailGateway = GatewayAbstraction.createImplementation({
    implementation: SendTestMailGatewayImpl,
    dependencies: [MainGraphQLClient]
});
