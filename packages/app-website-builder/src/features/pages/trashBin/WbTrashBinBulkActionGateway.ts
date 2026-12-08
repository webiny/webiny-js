import type { ITrashBinBulkActionGateway } from "@webiny/app-admin/features/trashBin/abstractions.js";
import type { ITrashBinBulkActionParams } from "@webiny/app-admin/features/trashBin/abstractions.js";
import type { ITrashBinBulkActionResult } from "@webiny/app-admin/features/trashBin/abstractions.js";
import { TrashBinBulkActionGateway } from "@webiny/app-admin/features/trashBin/abstractions.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";

interface BulkActionsErrorResponse {
    code: string;
    message: string;
    data?: unknown;
}

interface BulkActionsResponse {
    websiteBuilder: {
        bulkActions: {
            data: { id: string } | null;
            error: BulkActionsErrorResponse | null;
        };
    };
}

class WbTrashBinBulkActionGatewayImpl implements ITrashBinBulkActionGateway {
    constructor(private client: MainGraphQLClient.Interface) {}

    async execute(params: ITrashBinBulkActionParams): Promise<ITrashBinBulkActionResult> {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<BulkActionsResponse>({
                query: `
                mutation WbBulkActions($action: WbBulkActionsInput!) {
                    websiteBuilder {
                        bulkActions(action: $action) {
                            data {
                                id
                            }
                            error {
                                code
                                message
                                data
                            }
                        }
                    }
                }
            `,
                variables: { action: params }
            });

            return response.websiteBuilder.bulkActions;
        });

        if (!data) {
            throw new GatewayError({ message: "Could not perform the bulk action." });
        }

        return data;
    }
}

export const WbTrashBinBulkActionGateway = TrashBinBulkActionGateway.createImplementation({
    implementation: WbTrashBinBulkActionGatewayImpl,
    dependencies: [MainGraphQLClient]
});
