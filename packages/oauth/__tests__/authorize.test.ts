import { describe, expect, it } from "vitest";
import { GetAuthorizationRequestByIdUseCase } from "~/api/features/authorizationRequests/getAuthorizationRequestById/index.js";
import { TEST_ADMIN_URL, TEST_API_URL } from "./helpers/createOAuthTestHandler.js";
import { createOAuthTestHandler } from "./helpers/createOAuthTestHandler.js";
import { REDIRECT_URI, authHeaders, createOAuthClient } from "./helpers/oauthClient.js";

const USER = {
    id: "user-1",
    type: "admin",
    displayName: "Jane Doe",
    profile: { email: "jane@example.com" }
};

const GET_REQUEST = /* GraphQL */ `
    query GetRequest($id: ID!) {
        oauth {
            getAuthorizationRequest(id: $id) {
                data {
                    id
                    clientId
                    clientName
                    redirectHost
                    tenant {
                        id
                        name
                    }
                    expiresAt
                }
                error {
                    code
                    message
                }
            }
        }
    }
`;

const GET_REQUEST_CLIENT = /* GraphQL */ `
    query GetRequestClient($id: ID!) {
        oauth {
            getAuthorizationRequestClient(id: $id) {
                data {
                    clientId
                    clientName
                    clientRegistration
                }
                error {
                    code
                }
            }
        }
    }
`;

const DENY = /* GraphQL */ `
    mutation Deny($id: ID!) {
        oauth {
            denyAuthorizationRequest(id: $id) {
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
`;

// The query of a redirect to the client, as the client reads it.
const redirectParams = (location: string) => {
    return Object.fromEntries(new URL(location).searchParams.entries());
};

describe("OAuth authorize request", () => {
    it("stores a valid request and sends the browser to Admin's consent screen", async () => {
        const handler = createOAuthTestHandler({ identity: null });
        const client = createOAuthClient(handler);

        const { requestId, location } = await client.startLogin();

        expect(`${location.origin}${location.pathname}`).toBe(`${TEST_ADMIN_URL}/oauth/authorize`);
        const container = await handler.getRootContainer();
        const stored = await container
            .resolve(GetAuthorizationRequestByIdUseCase)
            .execute(requestId);
        expect(stored.value).toMatchObject({
            clientId: "test-cli",
            redirectUri: REDIRECT_URI,
            state: "state-1",
            codeChallengeMethod: "S256",
            scope: "webiny",
            issuer: TEST_API_URL
        });
    });

    it.each([
        ["an unknown client", { client_id: "someone-else" }, "invalid_client"],
        ["no client", { client_id: undefined }, "invalid_client"],
        ["no redirect URI", { redirect_uri: undefined }, "invalid_request"],
        [
            "a non-loopback redirect",
            { redirect_uri: "https://evil.example.com/cb" },
            "invalid_request"
        ],
        ["a localhost redirect", { redirect_uri: "http://localhost:53123/cb" }, "invalid_request"],
        [
            "an https loopback redirect",
            { redirect_uri: "https://127.0.0.1:53123/cb" },
            "invalid_request"
        ]
    ])("refuses %s on a page, without redirecting", async (_name, overrides, error) => {
        const handler = createOAuthTestHandler({ identity: null });
        const client = createOAuthClient(handler);

        const { response } = await client.authorize(overrides);

        expect(response.statusCode).toBe(400);
        expect(response.headers?.location).toBeUndefined();
        expect(response.headers?.["content-type"]).toContain("text/html");
        expect(response.body).toContain("Sign-in request refused");
        expect(response.body).toContain(error);
    });

    it.each([
        ["no PKCE challenge", { code_challenge: undefined }, "invalid_request"],
        ["the plain PKCE method", { code_challenge_method: "plain" }, "invalid_request"],
        ["no PKCE method", { code_challenge_method: undefined }, "invalid_request"],
        ["a malformed challenge", { code_challenge: "short" }, "invalid_request"],
        ["the token response type", { response_type: "token" }, "unsupported_response_type"],
        ["an unknown scope", { scope: "webiny admin" }, "invalid_scope"]
    ])("sends %s back to the client as an error", async (_name, overrides, error) => {
        const handler = createOAuthTestHandler({ identity: null });
        const client = createOAuthClient(handler);

        const { response } = await client.authorize(overrides);

        expect(response.statusCode).toBe(302);
        const location = response.headers!.location;
        expect(location.startsWith(REDIRECT_URI)).toBe(true);
        expect(redirectParams(location)).toMatchObject({
            error,
            state: "state-1",
            iss: TEST_API_URL
        });
    });

    it("refuses a request without state, sending it back to the client", async () => {
        const handler = createOAuthTestHandler({ identity: null });
        const client = createOAuthClient(handler);

        const { response } = await client.authorize({ state: undefined });

        expect(response.statusCode).toBe(302);
        const params = redirectParams(response.headers!.location);
        expect(params).toMatchObject({ error: "invalid_request", iss: TEST_API_URL });
        expect(params.state).toBeUndefined();
    });

    it("tells the client the API doesn't know where Admin is, instead of a broken redirect", async () => {
        const handler = createOAuthTestHandler({ identity: null, adminUrl: null });
        const client = createOAuthClient(handler);

        const { response } = await client.authorize();

        expect(response.statusCode).toBe(302);
        const params = redirectParams(response.headers!.location);
        expect(params.error).toBe("server_error");
        expect(params.error_description).toContain("Admin app's URL");
    });
});

describe("OAuth consent in Admin", () => {
    it("shows the pending request to the signed-in user", async () => {
        const handler = createOAuthTestHandler({ identity: USER });
        const client = createOAuthClient(handler);
        const { requestId } = await client.startLogin();

        const { body } = await client.graphql(GET_REQUEST, { id: requestId });

        expect(body.data.oauth.getAuthorizationRequest).toMatchObject({
            data: {
                id: requestId,
                clientId: "test-cli",
                clientName: "Test CLI",
                redirectHost: "127.0.0.1:53123",
                tenant: { id: "root", name: "Root" }
            },
            error: null
        });
    });

    it("refuses to show or decide a request to someone who isn't signed in", async () => {
        const handler = createOAuthTestHandler({ identity: null });
        const client = createOAuthClient(handler);
        const { requestId } = await client.startLogin();

        const shown = await client.graphql(GET_REQUEST, { id: requestId });
        const approved = await client.approve(requestId);

        expect(shown.body.data.oauth.getAuthorizationRequest.error.code).toBe(
            "OAuth/Session/NotAuthenticated"
        );
        expect(approved.error.code).toBe("OAuth/Session/NotAuthenticated");
    });

    it("names the app behind a pending request to someone who isn't signed in, and nothing else", async () => {
        const handler = createOAuthTestHandler({ identity: null });
        const client = createOAuthClient(handler);
        const { requestId } = await client.startLogin();

        const { body } = await client.graphql(GET_REQUEST_CLIENT, { id: requestId });

        expect(body.data.oauth.getAuthorizationRequestClient).toEqual({
            data: {
                clientId: "test-cli",
                clientName: "Test CLI",
                clientRegistration: expect.any(String)
            },
            error: null
        });
    });

    it("refuses to name the app behind an unknown or already decided request", async () => {
        const handler = createOAuthTestHandler({ identity: USER });
        const client = createOAuthClient(handler);
        const { requestId } = await client.startLogin();
        await client.approve(requestId);

        const used = await client.graphql(GET_REQUEST_CLIENT, { id: requestId });
        const unknown = await client.graphql(GET_REQUEST_CLIENT, { id: "no-such-request" });

        for (const { body } of [used, unknown]) {
            expect(body.data.oauth.getAuthorizationRequestClient).toMatchObject({
                data: null,
                error: { code: "OAuth/AuthorizationRequest/NotFound" }
            });
        }
    });

    it("approves once: the code goes to the client with its state and the issuer", async () => {
        const handler = createOAuthTestHandler({ identity: USER });
        const client = createOAuthClient(handler);
        const { requestId } = await client.startLogin();

        const decision = await client.approve(requestId);
        const again = await client.approve(requestId);

        expect(decision.error).toBe(null);
        const params = redirectParams(decision.data.redirectUrl);
        expect(params.code).toMatch(/^[A-Za-z0-9_-]{43}$/);
        expect(params).toMatchObject({ state: "state-1", iss: TEST_API_URL });
        expect(again.error.code).toBe("OAuth/AuthorizationRequest/NotFound");
    });

    it("sends access_denied to the client when the user denies", async () => {
        const handler = createOAuthTestHandler({ identity: USER });
        const client = createOAuthClient(handler);
        const { requestId } = await client.startLogin();

        const { body } = await client.graphql(DENY, { id: requestId });

        const decision = body.data.oauth.denyAuthorizationRequest;
        expect(decision.error).toBe(null);
        expect(redirectParams(decision.data.redirectUrl)).toMatchObject({
            error: "access_denied",
            state: "state-1",
            iss: TEST_API_URL
        });
        // Answered: it can't be approved afterwards.
        expect((await client.approve(requestId)).error.code).toBe(
            "OAuth/AuthorizationRequest/NotFound"
        );
    });

    it("refuses an approval from a user who can do nothing in the tenant", async () => {
        const handler = createOAuthTestHandler({ identity: USER });
        const client = createOAuthClient(handler);
        const { requestId } = await client.startLogin();

        handler.setSignedInPermissions([]);

        const decision = await client.approve(requestId);
        expect(decision.error.code).toBe("OAuth/Tenant/NoAccess");
    });

    it("never lets a client approve a login with a Webiny token", async () => {
        const handler = createOAuthTestHandler({ identity: USER });
        const client = createOAuthClient(handler);
        const tokens = await client.login();
        const { requestId } = await client.startLogin();

        handler.signIn(null);
        handler.setPermissions(USER.id, [{ name: "*" }]);
        const { body } = await client.graphql(
            /* GraphQL */ `
                mutation Approve($id: ID!, $tenants: [ID!]!) {
                    oauth {
                        approveAuthorizationRequest(id: $id, tenants: $tenants) {
                            error {
                                code
                            }
                        }
                    }
                }
            `,
            { id: requestId, tenants: ["root"] },
            authHeaders(tokens.access_token)
        );

        expect(body.data.oauth.approveAuthorizationRequest.error.code).toBe(
            "OAuth/Client/NotAllowed"
        );
    });
});
