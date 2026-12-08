import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import { CmsGraphQLClient } from "~/features/graphQLClient/abstractions.js";
import type { CmsContentEntry } from "~/types.js";
import type { CmsErrorResponse } from "~/types.js";
import type { CmsModel } from "~/types.js";
import { EntryGraphQLFields } from "../abstractions.js";
import { DuplicateEntryGateway as GatewayAbstraction } from "./abstractions.js";
import { type IDuplicateEntryParams } from "./abstractions.js";

interface DuplicateEntryResponse {
    content: {
        data: CmsContentEntry | null;
        error: CmsErrorResponse | null;
    };
}

function createMutation(model: CmsModel, fields: EntryGraphQLFields.Interface) {
    return /* GraphQL */ `
        mutation CmsEntriesDuplicate${model.singularApiName}($revision: ID!) {
            content: duplicate${model.singularApiName}(revision: $revision) {
                data {
                    ${fields.getSystemFields(model)}
                    ${fields.getValuesBlock(model)}
                }
                error { message code data }
            }
        }
    `;
}

class DuplicateEntryGatewayImpl implements GatewayAbstraction.Interface {
    constructor(
        private client: CmsGraphQLClient.Interface,
        private fields: EntryGraphQLFields.Interface
    ) {}

    async execute({ model, revisionId }: IDuplicateEntryParams): GatewayAbstraction.Return {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<DuplicateEntryResponse>({
                query: createMutation(model, this.fields),
                variables: { revision: revisionId }
            });

            return response.content;
        });
        return data;
    }
}

export const DuplicateEntryGateway = GatewayAbstraction.createImplementation({
    implementation: DuplicateEntryGatewayImpl,
    dependencies: [CmsGraphQLClient, EntryGraphQLFields]
});
