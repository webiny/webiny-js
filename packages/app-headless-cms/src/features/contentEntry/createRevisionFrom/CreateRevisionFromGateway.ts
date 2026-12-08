import { CmsGraphQLClient } from "~/features/graphQLClient/abstractions.js";
import type { CmsContentEntry } from "~/types.js";
import type { CmsErrorResponse } from "~/types.js";
import type { CmsModel } from "~/types.js";
import { EntryGraphQLFields } from "../abstractions.js";
import { CreateRevisionFromGateway as GatewayAbstraction } from "./abstractions.js";
import { type ICreateRevisionFromParams } from "./abstractions.js";
import { EntryDataPreparer } from "~/features/contentEntry/valueTransformers/EntryDataPreparer.js";
import { CmsEntryError } from "~/features/contentEntry/CmsEntryError.js";

interface CreateRevisionFromResponse {
    content: {
        data: CmsContentEntry | null;
        error: CmsErrorResponse | null;
    };
}

function createMutation(model: CmsModel, fields: EntryGraphQLFields.Interface) {
    return /* GraphQL */ `
        mutation CmsCreate${model.singularApiName}From($revision: ID!, $data: ${model.singularApiName}Input, $options: CreateRevisionCmsEntryOptionsInput) {
            content: create${model.singularApiName}From(revision: $revision, data: $data, options: $options) {
                data {
                    ${fields.getSystemFields(model)}
                    ${fields.getValuesBlock(model)}
                }
                error { message code data }
            }
        }`;
}

class CreateRevisionFromGatewayImpl implements GatewayAbstraction.Interface {
    constructor(
        private client: CmsGraphQLClient.Interface,
        private preparer: EntryDataPreparer.Interface,
        private fields: EntryGraphQLFields.Interface
    ) {}

    async execute({ model, revisionId, data, options }: ICreateRevisionFromParams) {
        const preparedData = data ? this.preparer.prepareEntryData(data, model.fields) : data;

        const response = await this.client.execute<CreateRevisionFromResponse>({
            query: createMutation(model, this.fields),
            variables: { revision: revisionId, data: preparedData, options }
        });

        const { data: entry, error } = response.content;

        if (!entry) {
            throw new CmsEntryError(error, "Could not create revision");
        }

        return entry;
    }
}

export const CreateRevisionFromGateway = GatewayAbstraction.createImplementation({
    implementation: CreateRevisionFromGatewayImpl,
    dependencies: [CmsGraphQLClient, EntryDataPreparer, EntryGraphQLFields]
});
