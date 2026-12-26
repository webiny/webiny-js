import { describe, expect, it } from "vitest";
import { OAuthConfig } from "~/api/domain/OAuthConfig.js";
import { IssuerDomain } from "~/api/domain/IssuerDomain.js";
import { createOAuthTestHandler, TEST_API_URL } from "./helpers/createOAuthTestHandler.js";
import { createOAuthClient } from "./helpers/oauthClient.js";

const USER = { id: "user-1", type: "admin", displayName: "Jane Doe" };

// What the standalone dev proxy tells the API about the URL the client used.
const DEV_PROXY_HEADERS = {
    host: "127.0.0.1:41001",
    "x-forwarded-host": "localhost:3001",
    "x-forwarded-proto": "http",
    "x-forwarded-prefix": "/api"
};

const getMetadata = async (handler: ReturnType<typeof createOAuthTestHandler>, headers = {}) => {
    const response = await handler.request({
        path: "/.well-known/oauth-authorization-server",
        headers
    });
    expect(response.statusCode).toBe(200);
    return response.body as Record<string, unknown>;
};

describe("OAuth issuer domain", () => {
    it("replaces the domain of a known API URL and keeps its path", async () => {
        const handler = createOAuthTestHandler({
            apiUrl: "http://localhost:3001/api",
            config: { issuerDomain: "abc.ngrok.app" }
        });

        // The request's own headers lose to the domain too.
        const metadata = await getMetadata(handler, DEV_PROXY_HEADERS);

        expect(metadata).toMatchObject({
            issuer: "https://abc.ngrok.app/api",
            authorization_endpoint: "https://abc.ngrok.app/api/oauth/authorize",
            token_endpoint: "https://abc.ngrok.app/api/oauth/token",
            jwks_uri: "https://abc.ngrok.app/api/oauth/jwks"
        });
    });

    it("is the bare domain when the known API URL has no path, as on AWS", async () => {
        const handler = createOAuthTestHandler({
            apiUrl: "https://d111111abcdef8.cloudfront.net",
            config: { issuerDomain: "abc.ngrok.app" }
        });

        const metadata = await getMetadata(handler);

        expect(metadata.issuer).toBe("https://abc.ngrok.app");
        expect(metadata.token_endpoint).toBe("https://abc.ngrok.app/oauth/token");
    });

    it("takes the path from the request's forwarded prefix when the API URL isn't known", async () => {
        const handler = createOAuthTestHandler({
            apiUrl: null,
            config: { issuerDomain: "abc.ngrok.app" }
        });

        const metadata = await getMetadata(handler, DEV_PROXY_HEADERS);

        expect(metadata.issuer).toBe("https://abc.ngrok.app/api");
        expect(metadata.authorization_endpoint).toBe("https://abc.ngrok.app/api/oauth/authorize");
    });

    it("keeps a port and serves the path-inserted metadata URL under the new issuer", async () => {
        const handler = createOAuthTestHandler({
            apiUrl: null,
            config: { issuerDomain: "abc.ngrok.app:8443" }
        });

        const response = await handler.request({
            path: "/.well-known/oauth-authorization-server/api",
            headers: DEV_PROXY_HEADERS
        });

        expect(response.statusCode).toBe(200);
        expect(response.body).toMatchObject({ issuer: "https://abc.ngrok.app:8443/api" });
    });

    it("sends the browser back to the client with the new issuer as `iss`", async () => {
        const handler = createOAuthTestHandler({
            identity: USER,
            apiUrl: "http://localhost:3001/api",
            config: { issuerDomain: "abc.ngrok.app" }
        });
        const client = createOAuthClient(handler);
        const { requestId } = await client.startLogin();

        const decision = await client.approve(requestId);

        expect(decision.error).toBe(null);
        const params = Object.fromEntries(new URL(decision.data.redirectUrl).searchParams);
        expect(params.iss).toBe("https://abc.ngrok.app/api");
    });

    describe("unset", () => {
        it("uses the deployment's API URL", async () => {
            const handler = createOAuthTestHandler();

            const metadata = await getMetadata(handler, DEV_PROXY_HEADERS);

            expect(metadata.issuer).toBe(TEST_API_URL);
        });

        it("uses the URL the request came in on when the deployment doesn't know it", async () => {
            const handler = createOAuthTestHandler({ apiUrl: null });

            const metadata = await getMetadata(handler, DEV_PROXY_HEADERS);

            expect(metadata.issuer).toBe("http://localhost:3001/api");
        });
    });

    it("ignores a value that isn't a bare domain, as the config does any invalid setting", () => {
        expect(OAuthConfig.create({ issuerDomain: "https://abc.ngrok.app" }).issuerDomain).toBe(
            null
        );
        expect(OAuthConfig.create({ issuerDomain: "abc.ngrok.app/api" }).issuerDomain).toBe(null);
        expect(OAuthConfig.create({ issuerDomain: 42 }).issuerDomain).toBe(null);
        expect(OAuthConfig.create({}).issuerDomain).toBe(null);
        // One a URL can't have is ignored too, instead of failing the config.
        expect(OAuthConfig.create({ issuerDomain: "abc.123" }).issuerDomain).toBe(null);
        expect(OAuthConfig.create({ issuerDomain: "999.1.1.1" }).issuerDomain).toBe(null);
        // Normalised as a URL's host would be.
        expect(
            OAuthConfig.create({ issuerDomain: "ABC.ngrok.app:443" }).issuerDomain?.toString()
        ).toBe("abc.ngrok.app");
    });

    it("refuses a value that isn't a bare domain with an error naming it and saying why", () => {
        const parsed = IssuerDomain.parse("https://abc.ngrok.app");

        expect(parsed.isFail()).toBe(true);
        expect(parsed.error.code).toBe("OAuth/IssuerDomain/Invalid");
        expect(parsed.error.data).toEqual({ value: "https://abc.ngrok.app" });
        expect(parsed.error.message).toContain("has a scheme");
        expect(IssuerDomain.parse("abc.ngrok.app").value.toIssuer("/api")).toBe(
            "https://abc.ngrok.app/api"
        );
    });
});
