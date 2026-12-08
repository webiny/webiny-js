import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import { Redirect } from "~/domain/Redirect/Redirect.js";
import { REDIRECT_FIELDS } from "~/features/redirects/shared/graphqlFields.js";
import { UpdateRedirectGateway as GatewayAbstraction } from "./abstractions.js";
import { type UpdateRedirectParams } from "./abstractions.js";

const UPDATE_REDIRECT = /* GraphQL */ `
    mutation UpdateRedirect($id: ID!, $data: WbRedirectUpdateInput!) {
        websiteBuilder {
            updateRedirect(id: $id, data: $data) {
                data {
                    ${REDIRECT_FIELDS}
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

interface UpdateRedirectResponse {
    websiteBuilder: {
        updateRedirect: {
            data: Record<string, unknown> | null;
            error: { code: string; message: string; data: any } | null;
        };
    };
}

class UpdateRedirectGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async execute(params: UpdateRedirectParams): GatewayAbstraction.Return {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<UpdateRedirectResponse>({
                query: UPDATE_REDIRECT,
                variables: {
                    id: params.id,
                    data: {
                        redirectFrom: params.redirectFrom,
                        redirectTo: params.redirectTo,
                        redirectType: params.redirectType,
                        isEnabled: params.isEnabled
                    }
                }
            });

            return response.websiteBuilder.updateRedirect;
        });

        return data ? Redirect.create(data) : null;
    }
}

export const UpdateRedirectGateway = GatewayAbstraction.createImplementation({
    implementation: UpdateRedirectGatewayImpl,
    dependencies: [MainGraphQLClient]
});
