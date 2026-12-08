import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import { CmsGraphQLClient } from "~/features/graphQLClient/abstractions.js";
import type { CmsContentEntry } from "~/types.js";
import type { CmsErrorResponse } from "~/types.js";
import type { CmsMetaResponse } from "~/types.js";
import type { CmsModel } from "~/types.js";
import { EntryGraphQLFields } from "../abstractions.js";
import { ListDeletedEntriesGateway as GatewayAbstraction } from "./abstractions.js";
import { type IListDeletedEntriesParams } from "./abstractions.js";

interface ListDeletedEntriesResponse {
    content: {
        data: CmsContentEntry[] | null;
        meta: CmsMetaResponse;
        error: CmsErrorResponse | null;
    };
}

function createQuery(model: CmsModel, fields: EntryGraphQLFields.Interface) {
    const queryName = `Deleted${model.pluralApiName}`;

    return /* GraphQL */ `
        query CmsEntriesList${queryName}($where: ${model.singularApiName}ListWhereInput, $sort: [${model.singularApiName}ListSorter], $limit: Int, $after: String, $search: String) {
            content: list${queryName}(where: $where, sort: $sort, limit: $limit, after: $after, search: $search) {
                data {
                    ${fields.getSystemFields(model)}
                    ${fields.getValuesBlock(model)}
                }
                meta { cursor hasMoreItems totalCount }
                error { message code data }
            }
        }
    `;
}

class ListDeletedEntriesGatewayImpl implements GatewayAbstraction.Interface {
    constructor(
        private client: CmsGraphQLClient.Interface,
        private fields: EntryGraphQLFields.Interface
    ) {}

    async execute(params: IListDeletedEntriesParams): GatewayAbstraction.Return {
        const { data, meta } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<ListDeletedEntriesResponse>({
                query: createQuery(params.model, this.fields),
                variables: {
                    where: params.where,
                    sort: params.sort,
                    limit: params.limit,
                    after: params.after,
                    search: params.search
                }
            });

            return response.content;
        });

        return {
            data: data || [],
            meta: meta || { cursor: null, hasMoreItems: false, totalCount: 0 }
        };
    }
}

export const ListDeletedEntriesGateway = GatewayAbstraction.createImplementation({
    implementation: ListDeletedEntriesGatewayImpl,
    dependencies: [CmsGraphQLClient, EntryGraphQLFields]
});
