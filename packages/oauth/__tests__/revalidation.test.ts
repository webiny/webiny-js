import { describe, expect, it } from "vitest";
import type { Container } from "@webiny/di";
import { Result } from "@webiny/feature/api";
import { GrantRevalidationError } from "~/api/domain/errors.js";
import type { Grant } from "~/api/domain/Grant.js";
import { OAuthGrantRevalidator } from "~/api/features/revalidation/abstractions.js";
import { GetGrantUseCase } from "~/api/features/grants/getGrant/index.js";
import { createOAuthTestHandler } from "./helpers/createOAuthTestHandler.js";
import { createOAuthClient } from "./helpers/oauthClient.js";

const USER = { id: "user-1", type: "admin", displayName: "Jane Doe" };

// A project's check against its IdP: users it lists as deactivated get no new tokens.
const deactivated = new Set<string>();

class IdpGrantRevalidatorImpl implements OAuthGrantRevalidator.Interface {
    constructor(private decoratee: OAuthGrantRevalidator.Interface) {}

    async revalidate(grant: Grant) {
        if (deactivated.has(grant.identity.id)) {
            return Result.fail(
                new GrantRevalidationError(grant.id, "The user was deactivated in the IdP.")
            );
        }
        return this.decoratee.revalidate(grant);
    }
}

const IdpGrantRevalidator = OAuthGrantRevalidator.createDecorator({
    decorator: IdpGrantRevalidatorImpl,
    dependencies: []
});

const setup = () => {
    deactivated.clear();
    const handler = createOAuthTestHandler({
        identity: USER,
        setup: (container: Container) => {
            container.registerDecorator(IdpGrantRevalidator);
        }
    });
    const client = createOAuthClient(handler);

    const login = async () => {
        handler.signIn(USER);
        const tokens = await client.login();
        handler.signIn(null);
        return tokens;
    };

    const grantStatus = async (accessToken: string) => {
        const [, payload] = accessToken.split(".");
        const claims = JSON.parse(Buffer.from(payload, "base64url").toString());
        const root = await handler.getRootContainer();
        const grant = await root.resolve(GetGrantUseCase).execute(claims.grant_id);
        return grant.isOk() ? grant.value?.status : undefined;
    };

    return { handler, client, login, grantStatus };
};

describe("Revalidating a connection on refresh", () => {
    it("refreshes while the user can still do something in one of its tenants", async () => {
        const { handler, client, login, grantStatus } = setup();
        const tokens = await login();
        handler.setPermissions(USER.id, [{ name: "cms.contentEntry", rwd: "r" }]);

        const refreshed = await client.refresh(tokens.refresh_token);
        expect(refreshed.statusCode).toBe(200);
        expect(await grantStatus(tokens.access_token)).toBe("active");
    });

    it("ends the connection once its user has no access left in any of its tenants", async () => {
        const { handler, client, login, grantStatus } = setup();
        const tokens = await login();
        // A deleted user, or one with every role removed, loads no permissions.
        handler.setPermissions(USER.id, []);

        const refreshed = await client.refresh(tokens.refresh_token);
        expect(refreshed.statusCode).toBe(400);
        expect(refreshed.body.error).toBe("invalid_grant");
        expect(refreshed.body.error_description).toContain("no longer has access");
        expect(await grantStatus(tokens.access_token)).toBe("revoked");

        // Access coming back later doesn't bring the connection back.
        handler.setPermissions(USER.id, [{ name: "*" }]);
        const after = await client.refresh(refreshed.body.refresh_token ?? tokens.refresh_token);
        expect(after.body.error).toBe("invalid_grant");
    });

    it("ends the connection when a project's revalidator refuses it", async () => {
        const { handler, client, login, grantStatus } = setup();
        const tokens = await login();
        handler.setPermissions(USER.id, [{ name: "*" }]);
        deactivated.add(USER.id);

        const refreshed = await client.refresh(tokens.refresh_token);
        expect(refreshed.body).toMatchObject({
            error: "invalid_grant",
            error_description: "The user was deactivated in the IdP."
        });
        expect(await grantStatus(tokens.access_token)).toBe("revoked");
    });
});
