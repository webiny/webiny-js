import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import { CmsGraphQLClient } from "~/features/graphQLClient/abstractions.js";
import type { CmsContentEntry } from "~/types.js";
import type { CmsErrorResponse } from "~/types.js";
import { EntryGraphQLFields } from "../abstractions.js";
import { GetEntryGateway as GatewayAbstraction } from "./abstractions.js";
import { GetEntryGraphQLFieldSelection } from "./abstractions.js";
import { type IGetEntryParams } from "./abstractions.js";
import { type IGetEntryGraphQLFieldSelection } from "./abstractions.js";

interface GetEntryResponse {
    content: {
        data: CmsContentEntry | null;
        error: CmsErrorResponse | null;
    };
}

class GetEntryGatewayImpl implements GatewayAbstraction.Interface {
    constructor(
        private client: CmsGraphQLClient.Interface,
        private fieldSelections: IGetEntryGraphQLFieldSelection[],
        private fields: EntryGraphQLFields.Interface
    ) {}

    async execute({ model, id }: IGetEntryParams): GatewayAbstraction.Return {
        const extraSelection: string[] = [];
        for (const selection of this.fieldSelections) {
            extraSelection.push(...selection.getSelection());
        }

        const query = /* GraphQL */ `
            query CmsEntriesGet${model.singularApiName}($revision: ID, $entryId: ID) {
                content: get${model.singularApiName}(revision: $revision, entryId: $entryId) {
                    data {
                        ${this.fields.getSystemFields(model)}
                        ${extraSelection.join("\n")}
                        ${this.fields.getValuesBlock(model)}
                    }
                    error { message code data }
                }
            }
        `;

        const isRevisionId = id.includes("#");

        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<GetEntryResponse>({
                query,
                variables: isRevisionId ? { revision: id } : { entryId: id }
            });

            return response.content;
        });
        return data;
    }
}

export const GetEntryGateway = GatewayAbstraction.createImplementation({
    implementation: GetEntryGatewayImpl,
    dependencies: [
        CmsGraphQLClient,
        [GetEntryGraphQLFieldSelection, { multiple: true }],
        EntryGraphQLFields
    ]
});
