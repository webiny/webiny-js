import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient";
import { GatewayError } from "@webiny/app/errors/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import { Redirect } from "~/domain/Redirect/Redirect.js";
import { REDIRECT_FIELDS } from "~/features/redirects/shared/graphqlFields.js";
import { CreateRedirectGateway as GatewayAbstraction } from "./abstractions.js";
import { type CreateRedirectGatewayParams } from "./abstractions.js";

const CREATE_REDIRECT = /* GraphQL */ `
    mutation CreateRedirect($data: WbRedirectCreateInput!) {
        websiteBuilder {
            createRedirect(data: $data) {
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

interface CreateRedirectResponse {
    websiteBuilder: {
        createRedirect: {
            data: Record<string, unknown> | null;
            error: { code: string; message: string; data: any } | null;
        };
    };
}

class CreateRedirectGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async execute(params: CreateRedirectGatewayParams): GatewayAbstraction.Return {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<CreateRedirectResponse>({
                query: CREATE_REDIRECT,
                variables: {
                    data: {
                        location: params.location,
                        redirectFrom: params.redirectFrom,
                        redirectTo: params.redirectTo,
                        redirectType: params.redirectType,
                        isEnabled: params.isEnabled
                    }
                }
            });

            return response.websiteBuilder.createRedirect;
        });

        if (!data) {
            throw new GatewayError({ message: "Could not create redirect." });
        }

        return Redirect.create(data);
    }
}

export const CreateRedirectGateway = GatewayAbstraction.createImplementation({
    implementation: CreateRedirectGatewayImpl,
    dependencies: [MainGraphQLClient]
});
