import type { ITrashBinListGateway } from "@webiny/app-admin/features/trashBin/abstractions.js";
import type { ITrashBinListGatewayParams } from "@webiny/app-admin/features/trashBin/abstractions.js";
import type { ITrashBinListGatewayResult } from "@webiny/app-admin/features/trashBin/abstractions.js";
import { TrashBinListGateway } from "@webiny/app-admin/features/trashBin/abstractions.js";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import { TRASH_PAGE_FIELDS } from "./shared.js";
import { toTrashBinItem } from "./shared.js";
import { type TrashPageDto } from "./shared.js";

interface ListDeletedPagesResponse {
    websiteBuilder: {
        listDeletedPages: {
            data: TrashPageDto[] | null;
            meta: { hasMoreItems: boolean; totalCount: number; cursor: string | null } | null;
            error: { code: string; message: string; data: unknown } | null;
        };
    };
}

class WbTrashBinListGatewayImpl implements ITrashBinListGateway {
    constructor(private client: MainGraphQLClient.Interface) {}

    async execute(params: ITrashBinListGatewayParams): Promise<ITrashBinListGatewayResult> {
        const { data, meta } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<ListDeletedPagesResponse>({
                query: `
                query WbListDeletedPages($where: WbPagesListWhereInput, $limit: Int, $after: String, $sort: [WbPageListSorter], $search: String) {
                    websiteBuilder {
                        listDeletedPages(where: $where, limit: $limit, after: $after, sort: $sort, search: $search) {
                            data {
                                ${TRASH_PAGE_FIELDS}
                            }
                            meta {
                                hasMoreItems
                                totalCount
                                cursor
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
                variables: {
                    where: params.where,
                    sort: params.sort,
                    limit: params.limit,
                    after: params.after,
                    search: params.search
                }
            });

            return response.websiteBuilder.listDeletedPages;
        });

        return {
            data: (data ?? []).map(toTrashBinItem),
            meta: {
                cursor: meta?.cursor ?? null,
                hasMoreItems: meta?.hasMoreItems ?? false,
                totalCount: meta?.totalCount ?? 0
            }
        };
    }
}

export const WbTrashBinListGateway = TrashBinListGateway.createImplementation({
    implementation: WbTrashBinListGatewayImpl,
    dependencies: [MainGraphQLClient]
});
