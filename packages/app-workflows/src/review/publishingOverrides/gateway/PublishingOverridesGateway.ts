import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/abstractions.js";
import { ERROR_FIELDS } from "~/review/gateway/reviewFields.js";
import type { WorkflowsOperationResponse } from "~/editor/gateway/dto.js";
import type { EditorEnvelope } from "~/editor/gateway/dto.js";
import { toOperationError } from "~/gateway/toOperationError.js";
import type { PublishingOverrideDto } from "../dto.js";
import { PublishingOverridesGateway as GatewayAbstraction } from "./abstractions.js";

const LIST_MY_PUBLISHING_OVERRIDES = /* GraphQL */ `
    query ListMyPublishingOverrides {
        workflows {
            listMyPublishingOverrides {
                data {
                    userId
                    app
                    targets
                }
                error {
                    ${ERROR_FIELDS}
                }
            }
        }
    }
`;

class PublishingOverridesGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async list(): Promise<PublishingOverrideDto[]> {
        const response = await this.client.execute<
            WorkflowsOperationResponse<
                "listMyPublishingOverrides",
                EditorEnvelope<PublishingOverrideDto[]>
            >
        >({ query: LIST_MY_PUBLISHING_OVERRIDES });

        const envelope = response.workflows.listMyPublishingOverrides;
        if (envelope.error || !envelope.data) {
            throw toOperationError(envelope.error);
        }
        return envelope.data;
    }
}

export const PublishingOverridesGateway = GatewayAbstraction.createImplementation({
    implementation: PublishingOverridesGatewayImpl,
    dependencies: [MainGraphQLClient]
});
