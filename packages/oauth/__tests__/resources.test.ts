import { describe, expect, it } from "vitest";
import jwt from "jsonwebtoken";
import { OAuthResource } from "~/api/features/resources/abstractions.js";
import { TEST_API_URL } from "./helpers/createOAuthTestHandler.js";
import { createOAuthTestHandler } from "./helpers/createOAuthTestHandler.js";
import { CLIENT_ID, REDIRECT_URI, createOAuthClient } from "./helpers/oauthClient.js";

const RESOURCE = `${TEST_API_URL}/test-resource`;
const MOVED_API_URL = "https://api.example.org";

// A feature that serves a resource of its own, the way an MCP endpoint registers `/mcp`.
class TestResourceImpl implements OAuthResource.Interface {
    readonly path = "/test-resource";
    readonly name = "Test resource";
}

const TestResource = OAuthResource.createImplementation({
    implementation: TestResourceImpl,
    dependencies: []
});

const setup = () => {
    const handler = createOAuthTestHandler({
        setup: container => {
            container.register(TestResource);
        }
    });
    const client = createOAuthClient(handler);

    // A browser login that asked for `resource`, up to the token response.
    const login = async (resource?: string, tokenResource?: string) => {
        const { response, pkce } = await client.authorize({ resource });
        expect(response.statusCode).toBe(302);
        const requestId = new URL(response.headers!.location).searchParams.get("request")!;

        const decision = await client.approve(requestId);
        const code = new URL(decision.data.redirectUrl).searchParams.get("code")!;

        const form: Record<string, string> = {
            grant_type: "authorization_code",
            client_id: CLIENT_ID,
            code,
            code_verifier: pkce.verifier,
            redirect_uri: REDIRECT_URI
        };
        if (tokenResource) {
            form.resource = tokenResource;
        }
        return handler.postForm("/oauth/token", form);
    };

    const refresh = (refreshToken: string, resource?: string) => {
        const form: Record<string, string> = {
            grant_type: "refresh_token",
            client_id: CLIENT_ID,
            refresh_token: refreshToken
        };
        if (resource) {
            form.resource = resource;
        }
        return handler.postForm("/oauth/token", form);
    };

    return { handler, client, login, refresh };
};

const audienceOf = (accessToken: string) => {
    const payload = jwt.decode(accessToken) as jwt.JwtPayload;
    return payload.aud;
};

describe("Resource indicators (RFC 8707)", () => {
    it("binds the token to the resource the client asked for, through every refresh", async () => {
        const { login, refresh } = setup();

        const tokens = await login(RESOURCE);
        expect(tokens.statusCode).toBe(200);
        expect(audienceOf(tokens.body.access_token)).toBe(RESOURCE);

        const refreshed = await refresh(tokens.body.refresh_token);
        expect(refreshed.statusCode).toBe(200);
        expect(audienceOf(refreshed.body.access_token)).toBe(RESOURCE);

        // Repeating the resource is fine, with or without a trailing slash.
        const repeated = await refresh(refreshed.body.refresh_token, `${RESOURCE}/`);
        expect(repeated.statusCode).toBe(200);
        expect(audienceOf(repeated.body.access_token)).toBe(RESOURCE);
    });

    it("keeps the API as the audience when the client names no resource, or the API itself", async () => {
        const { login } = setup();

        const implicit = await login();
        expect(audienceOf(implicit.body.access_token)).toBe(TEST_API_URL);

        const explicit = await login(`${TEST_API_URL}/`);
        expect(audienceOf(explicit.body.access_token)).toBe(TEST_API_URL);
    });

    it("gives a token for another resource no access to the API", async () => {
        const { handler, client, login } = setup();

        const tokens = await login(RESOURCE);
        // Only the token now, as the client has it: nobody signed in to Admin.
        handler.signIn(null);
        const { statusCode, body } = await client.whoami(tokens.body.access_token);

        // It authenticates nobody here, so the request runs as anonymous: its own endpoint checks it.
        expect(statusCode).toBe(200);
        expect(body.data.oauth.getCurrentSession.data).toBe(null);
        expect(body.data.oauth.getCurrentSession.error.code).toBe("OAuth/Session/NotAuthenticated");
    });

    it("refuses a resource that isn't this deployment's, at authorize", async () => {
        const { client } = setup();

        for (const resource of [
            "https://other.example.com/mcp",
            `${TEST_API_URL}/mcp`,
            "not a uri",
            `${RESOURCE}#fragment`
        ]) {
            const { response } = await client.authorize({ resource });
            expect(response.statusCode, resource).toBe(302);

            const location = new URL(response.headers!.location);
            expect(`${location.origin}${location.pathname}`).toBe(REDIRECT_URI);
            expect(location.searchParams.get("error"), resource).toBe("invalid_target");
        }
    });

    it("refuses a token request for a resource other than the approved one", async () => {
        const { login, refresh } = setup();

        const atCode = await login(RESOURCE, TEST_API_URL);
        expect(atCode.statusCode).toBe(400);
        expect(atCode.body.error).toBe("invalid_target");

        const tokens = await login(RESOURCE);
        const atRefresh = await refresh(tokens.body.refresh_token, TEST_API_URL);
        expect(atRefresh.statusCode).toBe(400);
        expect(atRefresh.body.error).toBe("invalid_target");
    });

    it("keeps a login for the API itself following the API's URL, which may change", async () => {
        const { handler, login, refresh } = setup();

        for (const resource of [undefined, TEST_API_URL, `${TEST_API_URL}/`]) {
            const tokens = await login(resource);
            expect(tokens.statusCode, resource).toBe(200);
            expect(audienceOf(tokens.body.access_token), resource).toBe(TEST_API_URL);

            handler.moveApi(MOVED_API_URL);
            const refreshed = await refresh(tokens.body.refresh_token, MOVED_API_URL);
            expect(refreshed.statusCode, resource).toBe(200);
            const payload = jwt.decode(refreshed.body.access_token) as jwt.JwtPayload;
            expect(payload.iss, resource).toBe(MOVED_API_URL);
            expect(payload.aud, resource).toBe(MOVED_API_URL);
            handler.moveApi(TEST_API_URL);
        }
    });

    it("binds a device login to its resource too", async () => {
        const { handler, client } = setup();

        const refused = await handler.postForm("/oauth/device_authorization", {
            client_id: CLIENT_ID,
            resource: `${TEST_API_URL}/mcp`
        });
        expect(refused.statusCode).toBe(400);
        expect(refused.body.error).toBe("invalid_target");

        const started = await handler.postForm("/oauth/device_authorization", {
            client_id: CLIENT_ID,
            resource: RESOURCE
        });
        expect(started.statusCode).toBe(200);

        const { body } = await client.graphql(
            /* GraphQL */ `
                mutation Approve($userCode: String!, $tenants: [ID!]!) {
                    oauth {
                        approveDeviceAuthorization(userCode: $userCode, tenants: $tenants) {
                            error {
                                message
                            }
                        }
                    }
                }
            `,
            { userCode: started.body.user_code, tenants: ["root"] }
        );
        expect(body.data.oauth.approveDeviceAuthorization.error).toBe(null);

        const tokens = await handler.postForm("/oauth/token", {
            grant_type: "urn:ietf:params:oauth:grant-type:device_code",
            client_id: CLIENT_ID,
            device_code: started.body.device_code
        });
        expect(tokens.statusCode).toBe(200);
        expect(audienceOf(tokens.body.access_token)).toBe(RESOURCE);
    });
});
