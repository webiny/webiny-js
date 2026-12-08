import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import type { Tenant } from "~/features/tenancy/abstractions.js";
import { LogInGateway as Abstraction } from "./abstractions.js";
import { LogInRepository } from "./abstractions.js";
import { createLoginMutation } from "./createLoginMutation.js";

type LoginResultDTO =
    | ({ __typename: "SecurityIdentity" } & LogInRepository.IdentityDTO)
    | { __typename: "SecurityLoginTenantSelection"; tenants: Tenant[] };

interface LoginMutationResponse {
    security: {
        login: {
            data: LoginResultDTO | null;
            error: {
                code: string;
                message: string;
                data: Record<string, any> | null;
            } | null;
        };
    };
}

class LogInGatewayImpl implements Abstraction.Interface {
    constructor(private graphqlClient: MainGraphQLClient.Interface) {}

    async execute(): Abstraction.Return {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.graphqlClient.execute<LoginMutationResponse>({
                query: createLoginMutation()
            });
            return response.security.login;
        });

        if (!data) {
            throw new GatewayError({ message: "Login returned no identity." });
        }

        if (data.__typename === "SecurityLoginTenantSelection") {
            return { step: "selectTenant", tenants: data.tenants };
        }

        const { __typename, ...identity } = data;
        return { step: "done", identity };
    }
}

export const LogInGateway = Abstraction.createImplementation({
    implementation: LogInGatewayImpl,
    dependencies: [MainGraphQLClient]
});
