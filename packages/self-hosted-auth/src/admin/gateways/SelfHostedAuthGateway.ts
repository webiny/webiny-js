import { createAbstraction } from "@webiny/feature/admin";
import { createFeature } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelope } from "@webiny/app/features/graphqlClient/index.js";

const LOGIN_MUTATION = /* GraphQL */ `
    mutation SelfHostedAuthLogin($email: String!, $password: String!) {
        selfHostedAuthLogin(email: $email, password: $password) {
            data {
                token
                expiresIn
            }
            error {
                code
                message
                data
            }
        }
    }
`;

const REQUEST_RESET_MUTATION = /* GraphQL */ `
    mutation SelfHostedAuthRequestPasswordReset($email: String!) {
        selfHostedAuthRequestPasswordReset(email: $email) {
            data
            error {
                code
                message
                data
            }
        }
    }
`;

const RESET_MUTATION = /* GraphQL */ `
    mutation SelfHostedAuthResetPassword($email: String!, $code: String!, $password: String!) {
        selfHostedAuthResetPassword(email: $email, code: $code, password: $password) {
            data
            error {
                code
                message
                data
            }
        }
    }
`;

export interface IssuedToken {
    token: string;
    expiresIn: number;
}

/**
 * Every failure, an error the API answered with or a request that never got an answer, is thrown as
 * a `GatewayError` with the API's own code, message and data.
 */
export interface ISelfHostedAuthGateway {
    /** `null` when the API answered with neither a token nor an error. */
    signIn(params: { email: string; password: string }): Promise<IssuedToken | null>;

    requestResetCode(params: { email: string }): Promise<void>;

    resetPassword(params: { email: string; code: string; password: string }): Promise<void>;
}

/**
 * The three calls the login screen makes, and the only place in the admin half of this package that
 * talks to the network.
 *
 * It sends the requests itself rather than going through `MainGraphQLClient`, which is the one way
 * it differs from gateways elsewhere. The screen renders before anyone is authenticated, and the
 * endpoint comes from the admin's own `resolveGraphqlUrl()` so that a relative API URL (what the dev
 * proxy bakes in) resolves the same way here as in the rest of the app.
 */
export const SelfHostedAuthGateway =
    createAbstraction<ISelfHostedAuthGateway>("SelfHostedAuthGateway");

export namespace SelfHostedAuthGateway {
    export type Interface = ISelfHostedAuthGateway;
    // Thrown, never returned: the use cases turn it into a failed `Result`.
    export type Error = GatewayError;
    export type Token = IssuedToken;
}

export interface SelfHostedAuthGatewayConfig {
    graphqlUrl: string;
}

class FetchSelfHostedAuthGateway implements ISelfHostedAuthGateway {
    constructor(private config: SelfHostedAuthGatewayConfig) {}

    async signIn(params: { email: string; password: string }) {
        return this.mutate<IssuedToken>(LOGIN_MUTATION, params);
    }

    async requestResetCode(params: { email: string }) {
        await this.mutate<boolean>(REQUEST_RESET_MUTATION, params);
    }

    async resetPassword(params: { email: string; code: string; password: string }) {
        await this.mutate<boolean>(RESET_MUTATION, params);
    }

    private async mutate<TData>(
        query: string,
        variables: Record<string, unknown>
    ): Promise<TData | null> {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await fetch(this.config.graphqlUrl, {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({ query, variables })
            });

            const body = await response.json();

            if (body?.errors?.length) {
                throw new Error("GraphQL errors", { cause: body.errors });
            }

            // One mutation per document, so whatever field came back is the one that was asked for.
            const payloads: GraphQLResponseEnvelope<TData | null>[] = Object.values(
                body?.data ?? {}
            );
            const payload = payloads[0];

            if (!payload) {
                throw new GatewayError({ message: "The API returned an unexpected response." });
            }

            return payload;
        });
        return data;
    }
}

export const SelfHostedAuthGatewayFeature = createFeature<void, [SelfHostedAuthGatewayConfig]>({
    name: "SelfHostedAuthGateway",
    register(container, config) {
        container.registerInstance(SelfHostedAuthGateway, new FetchSelfHostedAuthGateway(config));
    }
});
