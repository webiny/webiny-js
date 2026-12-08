import type { ITrashBinRestoreGateway } from "@webiny/app-admin/features/trashBin/abstractions.js";
import type { TrashBinItem } from "@webiny/app-admin/features/trashBin/abstractions.js";
import { TrashBinRestoreGateway } from "@webiny/app-admin/features/trashBin/abstractions.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import { TRASH_PAGE_FIELDS } from "./shared.js";
import { toTrashBinItem } from "./shared.js";
import { type TrashPageDto } from "./shared.js";

interface RestorePageResponse {
    websiteBuilder: {
        restorePage: {
            data: TrashPageDto | null;
            error: { code: string; message: string; data: unknown } | null;
        };
    };
}

class WbTrashBinRestoreGatewayImpl implements ITrashBinRestoreGateway {
    constructor(private client: MainGraphQLClient.Interface) {}

    async execute(id: string): Promise<TrashBinItem> {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<RestorePageResponse>({
                query: `
                mutation WbRestorePage($id: ID!) {
                    websiteBuilder {
                        restorePage(id: $id) {
                            data {
                                ${TRASH_PAGE_FIELDS}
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
                variables: { id }
            });

            return response.websiteBuilder.restorePage;
        });

        if (!data) {
            throw new GatewayError({ message: "Could not restore the page." });
        }

        return toTrashBinItem(data);
    }
}

export const WbTrashBinRestoreGateway = TrashBinRestoreGateway.createImplementation({
    implementation: WbTrashBinRestoreGatewayImpl,
    dependencies: [MainGraphQLClient]
});
