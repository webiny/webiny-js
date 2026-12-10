import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelope } from "@webiny/app/features/graphqlClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { TransportSettingsGateway as GatewayAbstraction } from "./abstractions.js";

const ERROR_FIELDS = /* GraphQL */ `
    error {
        message
        code
        data
    }
`;

const GET_TRANSPORT_SETTINGS = /* GraphQL */ `
    query GetTransportSettings($transport: String!) {
        mailer {
            getTransportSettings(transport: $transport) {
                data {
                    transport
                    settings
                    source
                }
                ${ERROR_FIELDS}
            }
        }
    }
`;

const SAVE_TRANSPORT_SETTINGS = /* GraphQL */ `
    mutation SaveTransportSettings($transport: String!, $settings: JSON!) {
        mailer {
            saveTransportSettings(transport: $transport, settings: $settings) {
                data {
                    transport
                    settings
                    source
                }
                ${ERROR_FIELDS}
            }
        }
    }
`;

type Envelope = GraphQLResponseEnvelope<GatewayAbstraction.Data | null>;

/*
 * The API always answers a successful call with the transport's data (its `settings` are null when
 * nothing is saved yet), so no data at all is a broken answer.
 */
const requireData = (data: GatewayAbstraction.Data | null): GatewayAbstraction.Data => {
    if (!data) {
        throw new GatewayError({ message: "No mailer settings data returned." });
    }
    return data;
};

class TransportSettingsGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async get(transport: string): Promise<GatewayAbstraction.Data> {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<{
                mailer: { getTransportSettings: Envelope };
            }>({ query: GET_TRANSPORT_SETTINGS, variables: { transport } });
            return response.mailer.getTransportSettings;
        });

        return requireData(data);
    }

    async save(
        transport: string,
        settings: Record<string, unknown>
    ): Promise<GatewayAbstraction.Data> {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<{
                mailer: { saveTransportSettings: Envelope };
            }>({ query: SAVE_TRANSPORT_SETTINGS, variables: { transport, settings } });
            return response.mailer.saveTransportSettings;
        });

        return requireData(data);
    }
}

export const TransportSettingsGateway = GatewayAbstraction.createImplementation({
    implementation: TransportSettingsGatewayImpl,
    dependencies: [MainGraphQLClient]
});
