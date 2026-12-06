import { UpdatePageRevisionDescriptionGateway as GatewayAbstraction } from "./abstractions.js";
import type { PageGatewayDto } from "~/features/pages/getPage/PageGatewayDto.js";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import { getPageGraphQLFields } from "~/features/pages/shared/pageGraphQLFields.js";

const UPDATE_PAGE_REVISION_DESCRIPTION = /* GraphQL */ `
    mutation UpdatePageRevisionDescription($id: ID!, $revisionDescription: String) {
        websiteBuilder {
            updatePageRevisionDescription(id: $id, revisionDescription: $revisionDescription) {
                data {
                    ${getPageGraphQLFields(["properties", "metadata"]).join("\n")}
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

interface UpdatePageRevisionDescriptionVariables {
    id: string;
    revisionDescription: string | undefined;
}

type UpdatePageRevisionDescriptionResponse = {
    websiteBuilder: {
        updatePageRevisionDescription: {
            data: PageGatewayDto | null;
            error: { code: string; message: string; data: any } | null;
        };
    };
};

class UpdatePageRevisionDescriptionGatewayImpl implements GatewayAbstraction.Interface {
    public constructor(private readonly client: MainGraphQLClient.Interface) {}

    public async execute(
        id: string,
        revisionDescription: string | undefined
    ): GatewayAbstraction.Return {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<
                UpdatePageRevisionDescriptionResponse,
                UpdatePageRevisionDescriptionVariables
            >({
                query: UPDATE_PAGE_REVISION_DESCRIPTION,
                variables: {
                    id,
                    revisionDescription
                }
            });

            return response.websiteBuilder.updatePageRevisionDescription;
        });
        return data;
    }
}

export const UpdatePageRevisionDescriptionGateway = GatewayAbstraction.createImplementation({
    implementation: UpdatePageRevisionDescriptionGatewayImpl,
    dependencies: [MainGraphQLClient]
});
