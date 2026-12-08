import { GatewayError } from "@webiny/app/errors/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import { CmsGraphQLClient } from "~/features/graphQLClient/abstractions.js";
import type { CmsContentEntry } from "~/types.js";
import type { CmsErrorResponse } from "~/types.js";
import type { CmsModel } from "~/types.js";
import { EntryGraphQLFields } from "../abstractions.js";
import { CreateEntryGateway as GatewayAbstraction } from "./abstractions.js";
import { type ICreateEntryGatewayParams } from "./abstractions.js";
import { EntryDataPreparer } from "~/features/contentEntry/valueTransformers/EntryDataPreparer.js";

interface CreateEntryResponse {
    content: {
        data: CmsContentEntry | null;
        error: CmsErrorResponse | null;
    };
}

function createMutation(model: CmsModel, fields: EntryGraphQLFields.Interface) {
    return /* GraphQL */ `
        mutation CmsEntriesCreate${model.singularApiName}($data: ${model.singularApiName}Input!, $options: CreateCmsEntryOptionsInput) {
            content: create${model.singularApiName}(data: $data, options: $options) {
                data {
                    ${fields.getSystemFields(model)}
                    ${fields.getValuesBlock(model)}
                }
                error { message code data }
            }
        }
    `;
}

class CreateEntryGatewayImpl implements GatewayAbstraction.Interface {
    constructor(
        private client: CmsGraphQLClient.Interface,
        private preparer: EntryDataPreparer.Interface,
        private fields: EntryGraphQLFields.Interface
    ) {}

    async execute({ model, data, options }: ICreateEntryGatewayParams): GatewayAbstraction.Return {
        const preparedData = this.preparer.prepareEntryData(data, model.fields);

        const { data: entry } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<CreateEntryResponse>({
                query: createMutation(model, this.fields),
                variables: { data: preparedData, options }
            });

            return response.content;
        });

        if (!entry) {
            throw new GatewayError({ message: "Could not create entry." });
        }

        return entry;
    }
}

export const CreateEntryGateway = GatewayAbstraction.createImplementation({
    implementation: CreateEntryGatewayImpl,
    dependencies: [CmsGraphQLClient, EntryDataPreparer, EntryGraphQLFields]
});
