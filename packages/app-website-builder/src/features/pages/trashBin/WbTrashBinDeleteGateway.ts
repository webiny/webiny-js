import type { ITrashBinDeleteGateway } from "@webiny/app-admin/features/trashBin/abstractions.js";
import { TrashBinDeleteGateway } from "@webiny/app-admin/features/trashBin/abstractions.js";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";

interface DeletePageErrorResponse {
    code: string;
    message: string;
    data?: unknown;
}

interface DeletePageResponse {
    websiteBuilder: {
        deletePage: {
            data: boolean | null;
            error: DeletePageErrorResponse | null;
        };
    };
}

class WbTrashBinDeleteGatewayImpl implements ITrashBinDeleteGateway {
    constructor(private client: MainGraphQLClient.Interface) {}

    async execute(id: string): Promise<boolean> {
        await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<DeletePageResponse>({
                query: `
                mutation WbPermanentlyDeletePage($id: ID!, $permanently: Boolean!) {
                    websiteBuilder {
                        deletePage(id: $id, permanently: $permanently) {
                            data
                            error {
                                code
                                message
                                data
                            }
                        }
                    }
                }
            `,
                variables: { id, permanently: true }
            });

            return response.websiteBuilder.deletePage;
        });

        return true;
    }
}

export const WbTrashBinDeleteGateway = TrashBinDeleteGateway.createImplementation({
    implementation: WbTrashBinDeleteGatewayImpl,
    dependencies: [MainGraphQLClient]
});
