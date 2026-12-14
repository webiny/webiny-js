import { afterEach, describe, expect, it, vi } from "vitest";
import { TEST_ADMIN_URL } from "./helpers/createOAuthTestHandler.js";
import { createOAuthTestHandler } from "./helpers/createOAuthTestHandler.js";
import { CLIENT_ID, createOAuthClient } from "./helpers/oauthClient.js";

const USER = {
    id: "user-1",
    type: "admin",
    displayName: "Jane Doe",
    profile: { email: "jane@example.com" }
};

const DEVICE_CODE_GRANT = "urn:ietf:params:oauth:grant-type:device_code";

// Approving names the tenants the grant covers; denying names none.
const decisionMutation = (name: string) => {
    const approving = name === "approveDeviceAuthorization";
    const params = approving ? "$userCode: String!, $tenants: [ID!]!" : "$userCode: String!";
    const args = approving ? "userCode: $userCode, tenants: $tenants" : "userCode: $userCode";
    return /* GraphQL */ `
    mutation Decide(${params}) {
        oauth {
            ${name}(${args}) {
                data {
                    userCode
                    status
                }
                error {
                    code
                    message
                }
            }
        }
    }
`;
};

const GET_DEVICE = /* GraphQL */ `
    query GetDevice($userCode: String!) {
        oauth {
            getDeviceAuthorization(userCode: $userCode) {
                data {
                    userCode
                    clientName
                    tenant {
                        id
                    }
                }
                error {
                    code
                }
            }
        }
    }
`;

const setup = (params: { adminUrl?: string | null } = {}) => {
    const handler = createOAuthTestHandler({ identity: null, ...params });
    const client = createOAuthClient(handler);

    const start = () => {
        return handler.postForm("/oauth/device_authorization", {
            client_id: CLIENT_ID,
            scope: "webiny"
        });
    };

    const poll = (deviceCode: string) => {
        return handler.postForm("/oauth/token", {
            grant_type: DEVICE_CODE_GRANT,
            client_id: CLIENT_ID,
            device_code: deviceCode
        });
    };

    // The user, signed in to Admin, deciding on the Device page.
    const decide = async (mutation: string, userCode: string, tenants: string[] = ["root"]) => {
        handler.signIn(USER);
        const { body } = await client.graphql(decisionMutation(mutation), { userCode, tenants });
        handler.signIn(null);
        return body.data.oauth[mutation];
    };

    return { handler, client, start, poll, decide };
};

// Lets the next poll come after the interval, without waiting for it.
const advance = (seconds: number) => {
    const now = Date.now();
    vi.spyOn(Date, "now").mockReturnValue(now + seconds * 1000);
};

afterEach(() => {
    vi.restoreAllMocks();
});

describe("OAuth device login", () => {
    it("hands out a device code and a user code for Admin's Device page", async () => {
        const { start } = setup();

        const response = await start();

        expect(response.statusCode).toBe(200);
        expect(response.headers?.["cache-control"]).toBe("no-store");
        const body = response.body;
        expect(body.user_code).toMatch(/^[BCDFGHJKLMNPQRSTVWXZ]{4}-[BCDFGHJKLMNPQRSTVWXZ]{4}$/);
        expect(body.device_code).toMatch(/^[A-Za-z0-9_-]{43}$/);
        expect(body.verification_uri).toBe(`${TEST_ADMIN_URL}/device`);
        expect(body.verification_uri_complete).toBe(
            `${TEST_ADMIN_URL}/device?user_code=${body.user_code}`
        );
        expect(body).toMatchObject({ expires_in: 600, interval: 5 });
    });

    it("keeps the device waiting, and slows it down when it polls too often", async () => {
        const { start, poll } = setup();
        const { body } = await start();

        const first = await poll(body.device_code);
        expect(first.body.error).toBe("authorization_pending");

        const tooSoon = await poll(body.device_code);
        expect(tooSoon.body.error).toBe("slow_down");
        expect(tooSoon.body.error_description).toContain("10 seconds");

        advance(10);
        const onTime = await poll(body.device_code);
        expect(onTime.body.error).toBe("authorization_pending");
    });

    it("logs the device in once the user approves its code in Admin", async () => {
        const { start, poll, decide, client, handler } = setup();
        const { body } = await start();

        handler.signIn(USER);
        // The user may type the code in any case, with or without the dash.
        const typed = body.user_code.replace("-", "").toLowerCase();
        const shown = await client.graphql(GET_DEVICE, { userCode: typed });
        expect(shown.body.data.oauth.getDeviceAuthorization).toMatchObject({
            data: { userCode: body.user_code, clientName: "Test CLI", tenant: { id: "root" } },
            error: null
        });
        handler.signIn(null);

        const approved = await decide("approveDeviceAuthorization", typed);
        expect(approved).toMatchObject({
            data: { userCode: body.user_code, status: "approved" },
            error: null
        });

        const tokens = await poll(body.device_code);
        expect(tokens.statusCode).toBe(200);
        expect(tokens.body).toMatchObject({ token_type: "Bearer", tenants: ["root"] });

        handler.setPermissions(USER.id, [{ name: "*" }]);
        const whoami = await client.whoami(tokens.body.access_token);
        expect(whoami.body.data.oauth.getCurrentSession.data.identity.id).toBe("user-1");

        // The device code is spent.
        expect((await poll(body.device_code)).body.error).toBe("expired_token");
        // And the user code can't be approved again.
        const again = await decide("approveDeviceAuthorization", body.user_code);
        expect(again.error.code).toBe("OAuth/DeviceAuthorization/NotFound");
    });

    it("tells the device when the user denies it", async () => {
        const { start, poll, decide } = setup();
        const { body } = await start();

        const denied = await decide("denyDeviceAuthorization", body.user_code);
        expect(denied.data.status).toBe("denied");

        const response = await poll(body.device_code);
        expect(response.body.error).toBe("access_denied");
    });

    it("refuses to approve a device for no tenant, or for a tenant the user can't use", async () => {
        const { start, poll, decide } = setup();
        const { body } = await start();

        const forNone = await decide("approveDeviceAuthorization", body.user_code, []);
        expect(forNone.error.code).toBe("OAuth/Tenant/NoneSelected");

        const forOther = await decide("approveDeviceAuthorization", body.user_code, [
            "root",
            "someone-elses"
        ]);
        expect(forOther.error.code).toBe("OAuth/Tenant/NoAccess");

        // Still waiting: nothing was approved.
        expect((await poll(body.device_code)).body.error).toBe("authorization_pending");
    });

    it("finds no login for a code nobody started", async () => {
        const { decide } = setup();

        const decision = await decide("approveDeviceAuthorization", "BCDF-GHJK");

        expect(decision.error.code).toBe("OAuth/DeviceAuthorization/NotFound");
    });

    it("refuses to start when the API doesn't know where Admin is", async () => {
        const { start } = setup({ adminUrl: null });

        const response = await start();

        expect(response.statusCode).toBe(500);
        expect(response.body.error).toBe("server_error");
    });
});
