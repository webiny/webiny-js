import { GatewayError } from "@webiny/app/errors/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import { CmsGraphQLClient } from "~/features/graphQLClient/abstractions.js";
import type { CmsModel } from "~/types.js";
import type { CmsErrorResponse } from "~/types.js";
import type { UpdateModelParams } from "./abstractions.js";
import { UpdateModelGateway as GatewayAbstraction } from "./abstractions.js";

interface UpdateModelResponse {
    updateContentModel: {
        data: CmsModel | null;
        error: CmsErrorResponse | null;
    };
}

interface UpdateModelVariables {
    modelId: string;
    data: UpdateModelParams["data"];
}

const UPDATE_CONTENT_MODEL = /* GraphQL */ `
    mutation CmsUpdateContentModel($modelId: ID!, $data: CmsContentModelUpdateInput!) {
        updateContentModel(modelId: $modelId, data: $data) {
            data {
                description
                modelId
                singularApiName
                pluralApiName
                name
                icon
                savedOn
                plugin
                tags
                fields {
                    id
                    type
                    fieldId
                }
                group
                createdBy {
                    id
                    displayName
                    type
                }
                isBeingDeleted
                settings
            }
            error {
                message
                code
                data
            }
        }
    }
`;

class UpdateModelGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private client: CmsGraphQLClient.Interface) {}

    async execute(params: UpdateModelParams): GatewayAbstraction.Return {
        const { data: model } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<UpdateModelResponse, UpdateModelVariables>({
                query: UPDATE_CONTENT_MODEL,
                variables: { modelId: params.modelId, data: params.data }
            });

            return response.updateContentModel;
        });

        if (!model) {
            throw new GatewayError({ message: "Could not update content model." });
        }

        return model;
    }
}

export const UpdateModelGateway = GatewayAbstraction.createImplementation({
    implementation: UpdateModelGatewayImpl,
    dependencies: [CmsGraphQLClient]
});
