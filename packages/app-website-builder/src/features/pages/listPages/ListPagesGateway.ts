import { ListPagesGateway as GatewayAbstraction } from "./abstractions.js";
import { ListPagesGraphQLFieldSelection } from "./abstractions.js";
import { type IListPagesGatewayParams } from "./abstractions.js";
import { type IListPagesGraphQLFieldSelection } from "./abstractions.js";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { Page } from "~/domain/Page/Page.js";
import type { WbListMeta } from "~/types.js";
import { getPageGraphQLFields } from "~/features/pages/shared/pageGraphQLFields.js";

interface PageGqlDto {
    [key: string]: any;
}

type ListPagesResponse = {
    websiteBuilder: {
        listPages: {
            data: PageGqlDto[] | null;
            meta: WbListMeta | null;
            error: { code: string; message: string; data: any } | null;
        };
    };
};

class ListPagesGatewayImpl implements GatewayAbstraction.Interface {
    constructor(
        private client: MainGraphQLClient.Interface,
        private fieldSelections: IListPagesGraphQLFieldSelection[]
    ) {}

    async execute(params: IListPagesGatewayParams): GatewayAbstraction.Return {
        const extraFields = ["properties", "metadata"];
        for (const selection of this.fieldSelections) {
            extraFields.push(...selection.getSelection());
        }

        const fields = getPageGraphQLFields(extraFields);

        const query = /* GraphQL */ `
            query ListPages($where: WbPagesListWhereInput, $limit: Int, $after: String, $sort: [WbPageListSorter], $search: String) {
                websiteBuilder {
                    listPages(where: $where, limit: $limit, after: $after, sort: $sort, search: $search) {
                        data {
                            ${fields.join("\n")}
                        }
                        meta {
                            cursor
                            totalCount
                            hasMoreItems
                        }
                        error {
                            code
                            data
                            message
                        }
                    }
                }
            }
        `;

        const { data, meta } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<ListPagesResponse>({
                query,
                variables: {
                    ...params,
                    where: {
                        ...(params.where ?? {}),
                        latest: true
                    }
                }
            });

            return response.websiteBuilder.listPages;
        });

        if (!data) {
            throw new GatewayError({ message: "Could not fetch pages." });
        }

        return {
            data: data.map(dto => Page.create(dto)),
            meta: meta ?? { cursor: null, totalCount: 0, hasMoreItems: false }
        };
    }
}

export const ListPagesGateway = GatewayAbstraction.createImplementation({
    implementation: ListPagesGatewayImpl,
    dependencies: [MainGraphQLClient, [ListPagesGraphQLFieldSelection, { multiple: true }]]
});
