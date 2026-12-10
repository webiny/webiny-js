import { describe, expect, it } from "vitest";
import { createOAuthTestHandler } from "./helpers/createOAuthTestHandler.js";

// What the standalone dev proxy tells the API about the URL the client used.
const DEV_PROXY_HEADERS = {
    host: "127.0.0.1:41001",
    "x-forwarded-host": "localhost:3001",
    "x-forwarded-proto": "http",
    "x-forwarded-prefix": "/api"
};

const ISSUER = "http://localhost:3001/api";

// A deployment that doesn't know its own URL: the issuer comes from the proxy's headers.
const createHandler = () => createOAuthTestHandler({ apiUrl: null });

describe("OAuth server metadata and keys", () => {
    it("serves RFC 8414 metadata with every endpoint under the issuer", async () => {
        const handler = createHandler();

        const response = await handler.request({
            path: "/.well-known/oauth-authorization-server",
            headers: DEV_PROXY_HEADERS
        });

        expect(response.statusCode).toBe(200);
        expect(response.body).toEqual({
            issuer: ISSUER,
            authorization_endpoint: `${ISSUER}/oauth/authorize`,
            token_endpoint: `${ISSUER}/oauth/token`,
            device_authorization_endpoint: `${ISSUER}/oauth/device_authorization`,
            revocation_endpoint: `${ISSUER}/oauth/revoke`,
            registration_endpoint: `${ISSUER}/oauth/register`,
            jwks_uri: `${ISSUER}/oauth/jwks`,
            response_types_supported: ["code"],
            response_modes_supported: ["query"],
            grant_types_supported: [
                "authorization_code",
                "refresh_token",
                "urn:ietf:params:oauth:grant-type:device_code"
            ],
            code_challenge_methods_supported: ["S256"],
            token_endpoint_auth_methods_supported: [
                "none",
                "client_secret_post",
                "client_secret_basic"
            ],
            revocation_endpoint_auth_methods_supported: [
                "none",
                "client_secret_post",
                "client_secret_basic"
            ],
            scopes_supported: ["webiny"],
            authorization_response_iss_parameter_supported: true,
            client_id_metadata_document_supported: true
        });
    });

    it("serves the same metadata at the path-inserted URL of an issuer with a path", async () => {
        const handler = createHandler();

        // RFC 8414 §3.1: the issuer `http://localhost:3001/api` is asked here.
        const response = await handler.request({
            path: "/.well-known/oauth-authorization-server/api",
            headers: DEV_PROXY_HEADERS
        });

        expect(response.statusCode).toBe(200);
        expect(response.body).toMatchObject({ issuer: ISSUER });
    });

    it("publishes the ES256 public key with its kid, never the private part", async () => {
        const handler = createHandler();

        const response = await handler.request({ path: "/oauth/jwks" });

        expect(response.statusCode).toBe(200);
        const { keys } = response.body;
        expect(keys).toHaveLength(1);
        expect(keys[0]).toMatchObject({ kty: "EC", crv: "P-256", alg: "ES256", use: "sig" });
        expect(keys[0].kid).toMatch(/^[0-9a-f]{64}$/);
        expect(keys[0]).not.toHaveProperty("d");

        // The same key on the next request: it was created once and stored.
        const again = await handler.request({ path: "/oauth/jwks" });
        expect(again.body.keys).toEqual(keys);
    });

    it("serves neither endpoint without the OAuth feature", async () => {
        const handler = createOAuthTestHandler({ oauth: false });

        const metadata = await handler.request({
            path: "/.well-known/oauth-authorization-server",
            headers: DEV_PROXY_HEADERS
        });
        const jwks = await handler.request({ path: "/oauth/jwks" });

        expect(metadata.statusCode).toBe(404);
        expect(jwks.statusCode).toBe(404);
    });
});
