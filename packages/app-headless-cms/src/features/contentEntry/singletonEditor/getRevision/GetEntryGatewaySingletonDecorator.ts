import { isSingletonModel } from "@webiny/app-headless-cms-common";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import { CmsGraphQLClient } from "~/features/graphQLClient/abstractions.js";
import type { CmsContentEntry } from "~/types.js";
import type { CmsErrorResponse } from "~/types.js";
import { EntryGraphQLFields } from "../../abstractions.js";
import { GetEntryGateway } from "../../getEntry/abstractions.js";
import { GetEntryGraphQLFieldSelection } from "../../getEntry/abstractions.js";
import { type IGetEntryGraphQLFieldSelection } from "../../getEntry/abstractions.js";
import { type IGetEntryParams } from "../../getEntry/abstractions.js";

interface GetSingletonRevisionResponse {
    content: {
        data: CmsContentEntry | null;
        error: CmsErrorResponse | null;
    };
}

class GetEntryGatewaySingleton implements GetEntryGateway.Interface {
    constructor(
        private client: CmsGraphQLClient.Interface,
        private fields: EntryGraphQLFields.Interface,
        private fieldSelections: IGetEntryGraphQLFieldSelection[],
        private decoratee: GetEntryGateway.Interface
    ) {}

    async execute(params: IGetEntryParams): GetEntryGateway.Return {
        const { model, id } = params;

        if (!isSingletonModel(model)) {
            return this.decoratee.execute(params);
        }

        const extraSelection: string[] = [];
        for (const selection of this.fieldSelections) {
            extraSelection.push(...selection.getSelection());
        }

        const selection = `
            ${this.fields.getSystemFields(model)}
            ${extraSelection.join("\n")}
            ${this.fields.getValuesBlock(model)}
        `;

        // A bare entry id (no `#`) has no revision to ask for, so the latest one is loaded.
        const isRevisionId = id.includes("#");

        let query = /* GraphQL */ `
            query CmsEntryGetSingletonLatest${model.singularApiName} {
                content: get${model.singularApiName}Latest {
                    data { ${selection} }
                    error { message code data }
                }
            }
        `;
        let variables: { revision: string } | undefined;

        if (isRevisionId) {
            query = /* GraphQL */ `
                query CmsEntryGetSingletonRevision${model.singularApiName}($revision: ID!) {
                    content: get${model.singularApiName}Revision(revision: $revision) {
                        data { ${selection} }
                        error { message code data }
                    }
                }
            `;
            variables = { revision: id };
        }

        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<GetSingletonRevisionResponse>({
                query,
                variables
            });

            return response.content;
        });
        return data;
    }
}

export const GetEntryGatewaySingletonDecorator = GetEntryGateway.createDecorator({
    decorator: GetEntryGatewaySingleton,
    dependencies: [
        CmsGraphQLClient,
        EntryGraphQLFields,
        [GetEntryGraphQLFieldSelection, { multiple: true }]
    ]
});
