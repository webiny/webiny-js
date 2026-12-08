import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import { CmsGraphQLClient } from "~/features/graphQLClient/abstractions.js";
import type { CmsContentEntry } from "~/types.js";
import type { CmsErrorResponse } from "~/types.js";
import type { CmsModel } from "~/types.js";
import { EntryGraphQLFields } from "../abstractions.js";
import { UpdateRevisionDescriptionGateway as GatewayAbstraction } from "./abstractions.js";
import { type IUpdateRevisionDescriptionParams } from "./abstractions.js";

interface UpdateRevisionDescriptionResponse {
    content: {
        data: CmsContentEntry | null;
        error: CmsErrorResponse | null;
    };
}

function createMutation(model: CmsModel, fields: EntryGraphQLFields.Interface) {
    return /* GraphQL */ `
        mutation CmsUpdate${model.singularApiName}RevisionDescription($revision: ID!, $revisionDescription: String!) {
            content: update${model.singularApiName}RevisionDescription(revision: $revision, revisionDescription: $revisionDescription) {
                data {
                    ${fields.getSystemFields(model)}
                    ${fields.getValuesBlock(model)}
                }
                error { message code data }
            }
        }`;
}

class UpdateRevisionDescriptionGatewayImpl implements GatewayAbstraction.Interface {
    constructor(
        private client: CmsGraphQLClient.Interface,
        private fields: EntryGraphQLFields.Interface
    ) {}

    async execute({
        model,
        id,
        revisionDescription
    }: IUpdateRevisionDescriptionParams): GatewayAbstraction.Return {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<UpdateRevisionDescriptionResponse>({
                query: createMutation(model, this.fields),
                variables: { revision: id, revisionDescription }
            });

            return response.content;
        });
        return data;
    }
}

export const UpdateRevisionDescriptionGateway = GatewayAbstraction.createImplementation({
    implementation: UpdateRevisionDescriptionGatewayImpl,
    dependencies: [CmsGraphQLClient, EntryGraphQLFields]
});
