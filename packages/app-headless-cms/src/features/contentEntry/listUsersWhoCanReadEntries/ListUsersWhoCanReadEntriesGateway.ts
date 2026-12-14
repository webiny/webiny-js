import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import { CmsGraphQLClient } from "~/features/graphQLClient/abstractions.js";
import type { CmsErrorResponse } from "~/types.js";
import { ListUsersWhoCanReadEntriesGateway as GatewayAbstraction } from "./abstractions.js";
import type { CmsEntriesReader } from "./abstractions.js";

interface ListUsersWhoCanReadEntriesResponse {
    readers: {
        data: CmsEntriesReader[] | null;
        error: CmsErrorResponse | null;
    };
}

const LIST_USERS_WHO_CAN_READ_ENTRIES = /* GraphQL */ `
    query CmsListUsersWhoCanReadEntries($modelId: ID!) {
        readers: listUsersWhoCanReadEntries(modelId: $modelId) {
            data {
                id
                displayName
            }
            error {
                code
                data
                message
            }
        }
    }
`;

class ListUsersWhoCanReadEntriesGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private client: CmsGraphQLClient.Interface) {}

    async execute(modelId: string): GatewayAbstraction.Return {
        const { data: readers } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<ListUsersWhoCanReadEntriesResponse>({
                query: LIST_USERS_WHO_CAN_READ_ENTRIES,
                variables: { modelId }
            });

            return response.readers;
        });

        return readers || [];
    }
}

export const ListUsersWhoCanReadEntriesGateway = GatewayAbstraction.createImplementation({
    implementation: ListUsersWhoCanReadEntriesGatewayImpl,
    dependencies: [CmsGraphQLClient]
});
