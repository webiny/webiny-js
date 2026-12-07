import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelope } from "@webiny/app/features/graphqlClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import type { MailerSettings } from "~/admin/types.js";
import type { TransportSettings } from "~/admin/types.js";
import { SaveSettingsGateway as GatewayAbstraction } from "./abstractions.js";

const SAVE_SETTINGS = /* GraphQL */ `
    mutation SaveTransportSettings($data: MailerTransportSettingsInput!) {
        mailer {
            saveSettings(data: $data) {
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

interface SaveSettingsResponse {
    mailer: {
        saveSettings: GraphQLResponseEnvelope<MailerSettings | null>;
    };
}

class SaveSettingsGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async execute(data: TransportSettings): GatewayAbstraction.Return {
        const { data: saved } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<SaveSettingsResponse>({
                query: SAVE_SETTINGS,
                variables: { data }
            });
            return response.mailer.saveSettings;
        });

        // A successful save always answers with what was stored.
        if (!saved) {
            throw new GatewayError({ message: "No mailer settings data returned." });
        }

        return saved;
    }
}

export const SaveSettingsGateway = GatewayAbstraction.createImplementation({
    implementation: SaveSettingsGatewayImpl,
    dependencies: [MainGraphQLClient]
});
