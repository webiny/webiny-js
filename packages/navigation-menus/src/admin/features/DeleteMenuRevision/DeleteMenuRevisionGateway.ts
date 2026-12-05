import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import {
    NavigationMenuGatewayError,
    TRANSPORT_ERROR_CODE
} from "~/admin/domain/NavigationMenuGatewayError.js";
import { DeleteMenuRevisionGateway as GatewayAbstraction } from "./abstractions.js";

const DELETE_MENU_REVISION = /* GraphQL */ `
    mutation DeleteMenuRevision($revisionId: ID!) {
        navigationMenus {
            deleteMenuRevision(revisionId: $revisionId) {
                data
                error {
                    code
                    message
                    data
                }
            }
        }
    }
`;

interface DeleteMenuRevisionErrorEnvelope {
    code: string | null;
    message: string | null;
    data: Record<string, unknown> | null;
}

interface DeleteMenuRevisionEnvelope {
    data: boolean | null;
    error: DeleteMenuRevisionErrorEnvelope | null;
}

interface DeleteMenuRevisionNavigationMenus {
    deleteMenuRevision: DeleteMenuRevisionEnvelope;
}

interface DeleteMenuRevisionResponse {
    navigationMenus: DeleteMenuRevisionNavigationMenus;
}

class DeleteMenuRevisionGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private readonly client: MainGraphQLClient.Interface) {}

    async execute(revisionId: string): Promise<boolean> {
        let envelope: DeleteMenuRevisionEnvelope;
        try {
            const response = await this.client.execute<DeleteMenuRevisionResponse>({
                query: DELETE_MENU_REVISION,
                variables: { revisionId }
            });
            envelope = response.navigationMenus.deleteMenuRevision;
        } catch (e) {
            throw new NavigationMenuGatewayError({
                code: TRANSPORT_ERROR_CODE,
                message: e instanceof Error ? e.message : "Could not delete the revision.",
                data: null
            });
        }

        if (envelope.error || envelope.data === null) {
            throw new NavigationMenuGatewayError({
                code: envelope.error?.code || TRANSPORT_ERROR_CODE,
                message: envelope.error?.message || "Could not delete the revision.",
                data: envelope.error?.data ?? null
            });
        }

        return envelope.data;
    }
}

export const DeleteMenuRevisionGateway = GatewayAbstraction.createImplementation({
    implementation: DeleteMenuRevisionGatewayImpl,
    dependencies: [MainGraphQLClient]
});
