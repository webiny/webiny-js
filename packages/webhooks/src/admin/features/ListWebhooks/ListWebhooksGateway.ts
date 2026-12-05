import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelopeError } from "@webiny/app/features/graphqlClient/index.js";
import {
    ListWebhooksGateway as GatewayAbstraction,
    type IListWebhooksInput,
    type IListWebhooksMeta
} from "./abstractions.js";
import type { Webhook } from "~/admin/shared/types.js";

const LIST_WEBHOOKS = /* GraphQL */ `
    query ListWebhooks(
        $where: ListWebhooksWhereInput
        $sort: [ListWebhooksSort!]
        $limit: Int
        $after: String
    ) {
        webhooks {
            listWebhooks(where: $where, sort: $sort, limit: $limit, after: $after) {
                data {
                    id
                    name
                    slug
                    endpointUrl
                    description
                    enabled
                    events
                    signingSecret
                    createdOn
                    modifiedOn
                }
                meta {
                    cursor
                    hasMoreItems
                    totalCount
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

interface ListWebhooksResponse {
    webhooks: {
        listWebhooks: {
            data: Webhook[] | null;
            meta: IListWebhooksMeta | null;
            error: GraphQLResponseEnvelopeError | null;
        };
    };
}

class ListWebhooksGraphQLGateway implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async execute(input: IListWebhooksInput): GatewayAbstraction.Return {
        return unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<ListWebhooksResponse>({
                query: LIST_WEBHOOKS,
                variables: {
                    where: input.where,
                    sort: input.sort,
                    limit: input.limit,
                    after: input.after
                }
            });

            const { data, meta, error } = response.webhooks.listWebhooks;
            return {
                data: {
                    items: data ?? [],
                    meta: meta ?? { cursor: null, hasMoreItems: false, totalCount: 0 }
                },
                error
            };
        });
    }
}

export const ListWebhooksGateway = GatewayAbstraction.createImplementation({
    implementation: ListWebhooksGraphQLGateway,
    dependencies: [MainGraphQLClient]
});
