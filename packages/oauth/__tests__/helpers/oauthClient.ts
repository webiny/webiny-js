import crypto from "node:crypto";
import { expect } from "vitest";
import { AuthenticationError } from "@webiny/api-core/features/security/authentication/AuthenticationContext/index.js";
import type { createOAuthTestHandler } from "./createOAuthTestHandler.js";
import { TEST_CLIENT_ID } from "./TestOAuthClients.js";

type Handler = ReturnType<typeof createOAuthTestHandler>;

export const CLIENT_ID = TEST_CLIENT_ID;
export const REDIRECT_URI = "http://127.0.0.1:53123/callback";

export interface Pkce {
    verifier: string;
    challenge: string;
}

export const createPkce = (): Pkce => {
    const verifier = crypto.randomBytes(32).toString("base64url");
    const challenge = crypto.createHash("sha256").update(verifier).digest("base64url");
    return { verifier, challenge };
};

/*
 * The test API authenticates the `authorization` header as it is (`AuthTriggerHandler`); the real
 * API strips `Bearer ` first. The token itself is what's under test.
 */
export const authHeaders = (accessToken: string, tenant = "root") => {
    return { authorization: accessToken, "x-tenant": tenant };
};

export interface TokenSet {
    access_token: string;
    refresh_token: string;
    token_type: string;
    expires_in: number;
    scope: string;
    tenants: string[];
}

/**
 * What a native app (an MCP client on the user's machine) does, against the test API: the authorize request, the user's decision in Admin
 * (as GraphQL with the user's own sign-in), the token requests, and GraphQL with the token.
 */
export const createOAuthClient = (handler: Handler) => {
    const authorize = async (overrides: Record<string, string | undefined> = {}) => {
        const pkce = createPkce();
        const query: Record<string, string> = {};
        const params: Record<string, string | undefined> = {
            response_type: "code",
            client_id: CLIENT_ID,
            redirect_uri: REDIRECT_URI,
            state: "state-1",
            code_challenge: pkce.challenge,
            code_challenge_method: "S256",
            scope: "webiny",
            ...overrides
        };
        for (const [key, value] of Object.entries(params)) {
            if (value !== undefined) {
                query[key] = value;
            }
        }

        const response = await handler.request({ path: "/oauth/authorize", query });
        return { response, pkce };
    };

    // The pending request id from the redirect to Admin's consent screen.
    const startLogin = async () => {
        const { response, pkce } = await authorize();
        expect(response.statusCode).toBe(302);
        const location = new URL(response.headers!.location);
        return { requestId: location.searchParams.get("request")!, pkce, location };
    };

    /*
     * A rejected token is a 401 in the API (`HttpIdentityLoaderDecorator`); the test API's own
     * authentication step throws it instead, so it is turned into the same answer here.
     */
    const graphql = async (
        query: string,
        variables: Record<string, unknown> = {},
        headers: Record<string, string> = {}
    ): Promise<{ body: any; statusCode: number; rejection?: string }> => {
        try {
            const [body, response] = await handler.invoke({ body: { query, variables }, headers });
            return { body, statusCode: response.statusCode as number };
        } catch (error) {
            if (error instanceof AuthenticationError) {
                return { body: null, statusCode: 401, rejection: error.message };
            }
            throw error;
        }
    };

    /*
     * The user's decision, made in Admin open in `tenant`, for the tenants they ticked: the one
     * Admin is in unless they ticked others.
     */
    const approve = async (requestId: string, tenant = "root", tenants: string[] = [tenant]) => {
        const { body } = await graphql(
            /* GraphQL */ `
                mutation Approve($id: ID!, $tenants: [ID!]!) {
                    oauth {
                        approveAuthorizationRequest(id: $id, tenants: $tenants) {
                            data {
                                redirectUrl
                            }
                            error {
                                code
                                message
                            }
                        }
                    }
                }
            `,
            { id: requestId, tenants },
            { "x-tenant": tenant }
        );
        return body.data.oauth.approveAuthorizationRequest;
    };

    const exchangeCode = async (code: string, verifier: string, redirectUri = REDIRECT_URI) => {
        return handler.postForm("/oauth/token", {
            grant_type: "authorization_code",
            client_id: CLIENT_ID,
            code,
            code_verifier: verifier,
            redirect_uri: redirectUri
        });
    };

    const refresh = async (refreshToken: string) => {
        return handler.postForm("/oauth/token", {
            grant_type: "refresh_token",
            client_id: CLIENT_ID,
            refresh_token: refreshToken
        });
    };

    const revoke = async (token: string) => {
        return handler.postForm("/oauth/revoke", { client_id: CLIENT_ID, token });
    };

    /**
     * The whole browser login, as `identity` (signed in to Admin in `tenant`) approving the grant
     * for `tenants`.
     */
    const login = async (tenant = "root", tenants: string[] = [tenant]): Promise<TokenSet> => {
        const { requestId, pkce } = await startLogin();
        const decision = await approve(requestId, tenant, tenants);
        expect(decision.error).toBe(null);

        const code = new URL(decision.data.redirectUrl).searchParams.get("code")!;
        const tokens = await exchangeCode(code, pkce.verifier);
        expect(tokens.statusCode).toBe(200);
        return tokens.body as TokenSet;
    };

    const whoami = async (accessToken: string, tenant = "root") => {
        return graphql(
            /* GraphQL */ `
                query WhoAmI {
                    oauth {
                        getCurrentSession {
                            data {
                                identity {
                                    id
                                    displayName
                                    email
                                }
                                tenant {
                                    id
                                }
                                tenants {
                                    id
                                    name
                                }
                                client {
                                    id
                                    name
                                }
                                grant {
                                    id
                                    expiresAt
                                }
                            }
                            error {
                                code
                                message
                            }
                        }
                    }
                }
            `,
            {},
            authHeaders(accessToken, tenant)
        );
    };

    return {
        authorize,
        startLogin,
        graphql,
        approve,
        exchangeCode,
        refresh,
        revoke,
        login,
        whoami
    };
};
