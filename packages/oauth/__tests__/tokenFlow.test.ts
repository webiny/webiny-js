import { afterEach, describe, expect, it, vi } from "vitest";
import jwt from "jsonwebtoken";
import { RefreshToken } from "~/api/domain/RefreshToken.js";
import { GetGrantUseCase } from "~/api/features/grants/getGrant/index.js";
import { TEST_API_URL } from "./helpers/createOAuthTestHandler.js";
import { createOAuthTestHandler } from "./helpers/createOAuthTestHandler.js";
import { CLIENT_ID, REDIRECT_URI, createOAuthClient } from "./helpers/oauthClient.js";

const USER = {
    id: "user-1",
    type: "admin",
    displayName: "Jane Doe",
    profile: { email: "jane@example.com" }
};

const HOUR = 60 * 60;

/*
 * A browser login as USER, then the CLI's side: nobody signed in to Admin, only the token, and
 * USER's permissions are what the token's requests get.
 */
const setup = (config?: { grantLifetime?: number; accessTokenLifetime?: number }) => {
    const handler = createOAuthTestHandler({ identity: USER, config });
    const client = createOAuthClient(handler);

    const login = async () => {
        handler.signIn(USER);
        const tokens = await client.login();
        handler.signIn(null);
        handler.setPermissions(USER.id, [{ name: "*" }]);
        return tokens;
    };

    // Whether the access token still gets the user in.
    const canUse = async (accessToken: string) => {
        const { body } = await client.whoami(accessToken);
        return body?.data?.oauth?.getCurrentSession?.data?.identity?.id === USER.id;
    };

    return { handler, client, login, canUse };
};

afterEach(() => {
    vi.restoreAllMocks();
});

describe("OAuth token flow", () => {
    it("logs in through Admin and the token acts as the user in the tenant", async () => {
        const { client, login } = setup();

        const tokens = await login();
        expect(tokens).toMatchObject({ token_type: "Bearer", scope: "webiny", tenants: ["root"] });
        expect(tokens.expires_in).toBe(30 * 60);

        const { body } = await client.whoami(tokens.access_token);
        expect(body.data.oauth.getCurrentSession).toMatchObject({
            data: {
                identity: { id: "user-1", displayName: "Jane Doe", email: "jane@example.com" },
                tenant: { id: "root" },
                client: { id: "test-cli", name: "Test CLI" }
            },
            error: null
        });
    });

    it("issues an ES256 access token that refers to its grant and carries no permissions", async () => {
        const { login } = setup();

        const tokens = await login();

        const decoded = jwt.decode(tokens.access_token, { complete: true })!;
        expect(decoded.header).toMatchObject({ alg: "ES256", typ: "at+jwt" });
        expect(decoded.header.kid).toMatch(/^[0-9a-f]{64}$/);
        expect(decoded.payload).toMatchObject({
            iss: TEST_API_URL,
            aud: TEST_API_URL,
            sub: "user-1",
            client_id: "test-cli",
            scope: "webiny"
        });
        expect(decoded.payload).toHaveProperty("grant_id");
        expect(decoded.payload).not.toHaveProperty("permissions");
        // The grant says which tenants the token works in.
        expect(decoded.payload).not.toHaveProperty("tenant");
    });

    it("refuses a code with the wrong PKCE verifier or redirect URI", async () => {
        const { client, handler } = setup();

        const { requestId, pkce } = await client.startLogin();
        const decision = await client.approve(requestId);
        const code = new URL(decision.data.redirectUrl).searchParams.get("code")!;
        handler.signIn(null);

        const wrongVerifier = await client.exchangeCode(code, "x".repeat(43));
        const wrongRedirect = await client.exchangeCode(
            code,
            pkce.verifier,
            "http://127.0.0.1:1/other"
        );
        const right = await client.exchangeCode(code, pkce.verifier);

        expect(wrongVerifier.statusCode).toBe(400);
        expect(wrongVerifier.body.error).toBe("invalid_grant");
        expect(wrongRedirect.body.error).toBe("invalid_grant");
        expect(right.statusCode).toBe(200);
    });

    it("revokes the grant when a used code is presented again", async () => {
        const { client, handler, canUse } = setup();

        const { requestId, pkce } = await client.startLogin();
        const decision = await client.approve(requestId);
        const code = new URL(decision.data.redirectUrl).searchParams.get("code")!;
        handler.signIn(null);
        handler.setPermissions(USER.id, [{ name: "*" }]);

        const first = await client.exchangeCode(code, pkce.verifier);
        expect(await canUse(first.body.access_token)).toBe(true);

        const second = await client.exchangeCode(code, pkce.verifier);
        expect(second.body.error).toBe("invalid_grant");

        expect(await canUse(first.body.access_token)).toBe(false);
        expect((await client.refresh(first.body.refresh_token)).body.error).toBe("invalid_grant");
    });

    it("lets no tokens through when one code is redeemed by two overlapping requests", async () => {
        const { client, handler, canUse } = setup();

        const { requestId, pkce } = await client.startLogin();
        const decision = await client.approve(requestId);
        const code = new URL(decision.data.redirectUrl).searchParams.get("code")!;
        handler.signIn(null);
        handler.setPermissions(USER.id, [{ name: "*" }]);

        const results = await Promise.all([
            client.exchangeCode(code, pkce.verifier),
            client.exchangeCode(code, pkce.verifier)
        ]);

        // One code never forks into two token chains: at most one request gets tokens, the other
        // is refused, and the grant is revoked, so whatever was issued stops working.
        const succeeded = results.filter(result => result.statusCode === 200);
        const refused = results.filter(result => result.statusCode === 400);
        expect(succeeded.length).toBeLessThanOrEqual(1);
        expect(refused.length).toBeGreaterThanOrEqual(1);
        expect(refused[0].body.error).toBe("invalid_grant");
        for (const result of succeeded) {
            expect(await canUse(result.body.access_token)).toBe(false);
            expect((await client.refresh(result.body.refresh_token)).body.error).toBe(
                "invalid_grant"
            );
        }
    });

    it("rotates the refresh token on every refresh", async () => {
        const { client, login, canUse } = setup();
        const tokens = await login();

        const refreshed = await client.refresh(tokens.refresh_token);

        expect(refreshed.statusCode).toBe(200);
        expect(refreshed.headers?.["cache-control"]).toBe("no-store");
        expect(refreshed.body.refresh_token).not.toBe(tokens.refresh_token);
        expect(refreshed.body.access_token).not.toBe(tokens.access_token);
        expect(await canUse(refreshed.body.access_token)).toBe(true);

        const again = await client.refresh(refreshed.body.refresh_token);
        expect(again.statusCode).toBe(200);
    });

    it("refuses a refresh token exchanged moments ago without revoking the grant", async () => {
        const { client, login, canUse } = setup();
        const tokens = await login();
        const refreshed = await client.refresh(tokens.refresh_token);

        // A client refreshing from two requests at once, or retrying one that timed out.
        const concurrent = await client.refresh(tokens.refresh_token);

        expect(concurrent.statusCode).toBe(400);
        expect(concurrent.body.error).toBe("invalid_grant");
        expect(await canUse(refreshed.body.access_token)).toBe(true);
        expect((await client.refresh(refreshed.body.refresh_token)).statusCode).toBe(200);
    });

    it("lets only one of two overlapping refreshes of one token through", async () => {
        const { client, login, canUse } = setup();
        const tokens = await login();

        const results = await Promise.all([
            client.refresh(tokens.refresh_token),
            client.refresh(tokens.refresh_token)
        ]);

        const succeeded = results.filter(result => result.statusCode === 200);
        const refused = results.filter(result => result.statusCode === 400);
        expect(succeeded).toHaveLength(1);
        expect(refused[0].body.error).toBe("invalid_grant");
        // The grant is kept: the winner's tokens work.
        expect(await canUse(succeeded[0].body.access_token)).toBe(true);
        expect((await client.refresh(succeeded[0].body.refresh_token)).statusCode).toBe(200);
    });

    it("revokes the whole grant when a rotated refresh token is presented again", async () => {
        const { client, login, canUse, handler } = setup();
        const tokens = await login();
        const refreshed = await client.refresh(tokens.refresh_token);

        // Past the grace for concurrent refreshes.
        const realNow = Date.now();
        vi.spyOn(Date, "now").mockReturnValue(realNow + (RefreshToken.REUSE_GRACE + 1) * 1000);

        const reused = await client.refresh(tokens.refresh_token);

        expect(reused.statusCode).toBe(400);
        expect(reused.body.error).toBe("invalid_grant");
        // Every token of the grant stops working, the newest included.
        expect(await canUse(refreshed.body.access_token)).toBe(false);
        expect((await client.refresh(refreshed.body.refresh_token)).body.error).toBe(
            "invalid_grant"
        );

        const container = await handler.getRootContainer();
        const grantId = (jwt.decode(tokens.access_token) as jwt.JwtPayload).grant_id;
        const grant = await container.resolve(GetGrantUseCase).execute(grantId);
        expect(grant.value).toMatchObject({ status: "revoked" });
    });

    it("never issues an access token that outlives its grant", async () => {
        const { login } = setup({ grantLifetime: HOUR, accessTokenLifetime: 2 * HOUR });

        const tokens = await login();

        expect(tokens.expires_in).toBeLessThanOrEqual(HOUR);
        expect(tokens.expires_in).toBeGreaterThan(HOUR - 5);
    });

    it("stops the grant at its absolute lifetime, even after refreshes", async () => {
        const { client, login, canUse } = setup({ grantLifetime: HOUR });
        const tokens = await login();
        const refreshed = await client.refresh(tokens.refresh_token);
        expect(refreshed.statusCode).toBe(200);

        const realNow = Date.now();
        vi.spyOn(Date, "now").mockReturnValue(realNow + HOUR * 1000 + 1000);

        const late = await client.refresh(refreshed.body.refresh_token);
        expect(late.statusCode).toBe(400);
        expect(late.body.error).toBe("invalid_grant");
        expect(await canUse(refreshed.body.access_token)).toBe(false);
    });

    it("revokes the grant on logout, by refresh token or by access token", async () => {
        const { client, login, canUse } = setup();

        const first = await login();
        const byRefresh = await client.revoke(first.refresh_token);
        expect(byRefresh.statusCode).toBe(200);
        expect(byRefresh.body).toBeFalsy();
        expect(await canUse(first.access_token)).toBe(false);
        expect((await client.refresh(first.refresh_token)).body.error).toBe("invalid_grant");

        const second = await login();
        expect((await client.revoke(second.access_token)).statusCode).toBe(200);
        expect(await canUse(second.access_token)).toBe(false);
        expect((await client.refresh(second.refresh_token)).body.error).toBe("invalid_grant");

        // Nothing to revoke is still a success (RFC 7009 §2.2).
        expect((await client.revoke("not-a-token")).statusCode).toBe(200);
    });

    it("answers bad token requests with RFC 6749 errors", async () => {
        const { handler } = setup();

        const noGrantType = await handler.postForm("/oauth/token", { client_id: CLIENT_ID });
        const unsupported = await handler.postForm("/oauth/token", {
            grant_type: "password",
            client_id: CLIENT_ID
        });
        const unknownClient = await handler.postForm("/oauth/token", {
            grant_type: "refresh_token",
            client_id: "someone-else",
            refresh_token: "x"
        });
        const unknownCode = await handler.postForm("/oauth/token", {
            grant_type: "authorization_code",
            client_id: CLIENT_ID,
            code: "nope",
            code_verifier: "x".repeat(43),
            redirect_uri: REDIRECT_URI
        });

        expect(noGrantType.body.error).toBe("invalid_request");
        expect(unsupported.body.error).toBe("unsupported_grant_type");
        expect(unknownClient.statusCode).toBe(401);
        expect(unknownClient.body.error).toBe("invalid_client");
        expect(unknownCode.body.error).toBe("invalid_grant");
        expect(unknownCode.headers?.["cache-control"]).toBe("no-store");
    });

    it("reads a form body however the transport hands it over", async () => {
        const { handler, login } = setup();
        const formFor = (refreshToken: string) => {
            return new URLSearchParams({
                grant_type: "refresh_token",
                client_id: CLIENT_ID,
                refresh_token: refreshToken
            }).toString();
        };
        const tokens = await login();

        // API Gateway: base64, without saying so.
        const base64 = await handler.request({
            method: "POST",
            path: "/oauth/token",
            body: Buffer.from(formFor(tokens.refresh_token)).toString("base64")
        });
        expect(base64.statusCode).toBe(200);

        // A transport that hands over the raw bytes.
        const bytes = await handler.request({
            method: "POST",
            path: "/oauth/token",
            body: Buffer.from(formFor(base64.body.refresh_token))
        });
        expect(bytes.statusCode).toBe(200);
    });

    it("refuses a token request with a repeated parameter", async () => {
        const { handler } = setup();

        const response = await handler.request({
            method: "POST",
            path: "/oauth/token",
            body: "grant_type=refresh_token&client_id=test-cli&refresh_token=a&refresh_token=b"
        });

        expect(response.body.error).toBe("invalid_request");
    });
});
