import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelopeError } from "@webiny/app/features/graphqlClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import type { SettingPlaceholderWarning } from "~/admin/domain/settings/SettingPlaceholder.js";
import { ListSettingPlaceholdersGateway as GatewayAbstraction } from "./abstractions/index.js";

const LIST_SETTING_PLACEHOLDERS = /* GraphQL */ `
    query ListSettingPlaceholders($key: String!, $context: JSON) {
        navigationMenus {
            listSettingPlaceholders(key: $key, context: $context) {
                data {
                    key
                    label
                    kind
                    uniquePerEntry
                    warning {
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

interface PlaceholderData {
    key: string;
    label: string;
    kind: string;
    uniquePerEntry: boolean | null;
    warning: SettingPlaceholderWarning | null;
}

interface ListSettingPlaceholdersEnvelope {
    data: PlaceholderData[] | null;
    error: GraphQLResponseEnvelopeError | null;
}

interface ListSettingPlaceholdersNavigationMenus {
    listSettingPlaceholders: ListSettingPlaceholdersEnvelope;
}

interface ListSettingPlaceholdersResponse {
    navigationMenus: ListSettingPlaceholdersNavigationMenus;
}

class ListSettingPlaceholdersGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private readonly client: MainGraphQLClient.Interface) {}

    async execute(key: string, context: Record<string, unknown> | null): GatewayAbstraction.Return {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<ListSettingPlaceholdersResponse>({
                query: LIST_SETTING_PLACEHOLDERS,
                variables: { key, context }
            });
            return response.navigationMenus.listSettingPlaceholders;
        });

        if (data === null) {
            throw new GatewayError({ message: "Could not load the placeholders." });
        }

        return data.map(placeholder => ({
            ...placeholder,
            uniquePerEntry: placeholder.uniquePerEntry ?? false
        }));
    }
}

export const ListSettingPlaceholdersGateway = GatewayAbstraction.createImplementation({
    implementation: ListSettingPlaceholdersGatewayImpl,
    dependencies: [MainGraphQLClient]
});
