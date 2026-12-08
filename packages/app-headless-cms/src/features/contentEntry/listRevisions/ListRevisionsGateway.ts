import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import { CmsGraphQLClient } from "~/features/graphQLClient/abstractions.js";
import type { CmsContentEntryRevision } from "~/types.js";
import type { CmsErrorResponse } from "~/types.js";
import type { CmsModel } from "~/types.js";
import { EntryGraphQLFields } from "../abstractions.js";
import { ListRevisionsGateway as GatewayAbstraction } from "./abstractions.js";
import { type IListRevisionsParams } from "./abstractions.js";

interface ListRevisionsResponse {
    revisions: {
        data: CmsContentEntryRevision[] | null;
        error: CmsErrorResponse | null;
    };
}

function createQuery(model: CmsModel, fields: EntryGraphQLFields.Interface) {
    return /* GraphQL */ `
        query CmsEntriesGet${model.singularApiName}Revisions($id: ID!) {
            revisions: get${model.singularApiName}Revisions(id: $id) {
                data {
                    ${fields.getSystemFields(model)}
                }
                error { message code data }
            }
        }
    `;
}

class ListRevisionsGatewayImpl implements GatewayAbstraction.Interface {
    constructor(
        private client: CmsGraphQLClient.Interface,
        private fields: EntryGraphQLFields.Interface
    ) {}

    async execute({ model, entryId }: IListRevisionsParams): GatewayAbstraction.Return {
        const { data: revisions } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<ListRevisionsResponse>({
                query: createQuery(model, this.fields),
                variables: { id: entryId }
            });

            return response.revisions;
        });

        return revisions || [];
    }
}

export const ListRevisionsGateway = GatewayAbstraction.createImplementation({
    implementation: ListRevisionsGatewayImpl,
    dependencies: [CmsGraphQLClient, EntryGraphQLFields]
});
