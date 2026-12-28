import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelopeError } from "@webiny/app/features/graphqlClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import type { SettingPreview } from "~/admin/domain/settings/SettingPreview.js";
import { PreviewSettingGateway as GatewayAbstraction } from "./abstractions/index.js";

const PREVIEW_SETTING = /* GraphQL */ `
    query PreviewSetting($key: String!, $value: String!, $context: JSON) {
        navigationMenus {
            previewSetting(key: $key, value: $value, context: $context) {
                data {
                    url
                    reason
                    placeholder
                    errors
                    warnings {
                        code
                        message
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

interface PreviewSettingEnvelope {
    data: SettingPreview | null;
    error: GraphQLResponseEnvelopeError | null;
}

interface PreviewSettingNavigationMenus {
    previewSetting: PreviewSettingEnvelope;
}

interface PreviewSettingResponse {
    navigationMenus: PreviewSettingNavigationMenus;
}

class PreviewSettingGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private readonly client: MainGraphQLClient.Interface) {}

    async execute(
        key: string,
        value: string,
        context: Record<string, unknown>
    ): GatewayAbstraction.Return {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<PreviewSettingResponse>({
                query: PREVIEW_SETTING,
                variables: { key, value, context }
            });
            return response.navigationMenus.previewSetting;
        });

        if (data === null) {
            throw new GatewayError({ message: "Could not preview the setting." });
        }

        return data;
    }
}

export const PreviewSettingGateway = GatewayAbstraction.createImplementation({
    implementation: PreviewSettingGatewayImpl,
    dependencies: [MainGraphQLClient]
});
