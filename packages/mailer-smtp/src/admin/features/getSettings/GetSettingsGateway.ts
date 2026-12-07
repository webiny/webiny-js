import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelope } from "@webiny/app/features/graphqlClient/index.js";
import type { MailerSettings } from "~/admin/types.js";
import { GetSettingsGateway as GatewayAbstraction } from "./abstractions.js";

const GET_SETTINGS = /* GraphQL */ `
    query GetMailerSettings {
        mailer {
            getSettings {
                data {
                    host
                    port
                    user
                    from
                    replyTo
                    source
                }
                error {
                    message
                    code
                    data
                }
            }
        }
    }
`;

interface GetSettingsResponse {
    mailer: {
        getSettings: GraphQLResponseEnvelope<MailerSettings | null>;
    };
}

class GetSettingsGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async execute(): GatewayAbstraction.Return {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<GetSettingsResponse>({
                query: GET_SETTINGS
            });
            return response.mailer.getSettings;
        });
        return data;
    }
}

export const GetSettingsGateway = GatewayAbstraction.createImplementation({
    implementation: GetSettingsGatewayImpl,
    dependencies: [MainGraphQLClient]
});
