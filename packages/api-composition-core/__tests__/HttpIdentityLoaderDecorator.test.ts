import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Container } from "@webiny/di";
import { HttpRouteDispatcher } from "@webiny/api-kernel-core";
import type { IHttpRequest } from "@webiny/api-kernel-core";
import { RawAuthToken as RawAuthTokenImpl } from "@webiny/api-core/features/requestContext/RawAuthToken.js";
import { RawAuthToken } from "@webiny/api-core/features/requestContext/index.js";
import { RequestIdentityLoader } from "@webiny/api-core/features/requestContext/index.js";
import { ProjectShutDownError } from "@webiny/api-core/features/wcp/ProjectStatusGuard/index.js";
import { ProjectLoginBlockedError } from "@webiny/api-core/features/wcp/ProjectStatusGuard/index.js";
import { ProjectStatus } from "@webiny/wcp";
import { HttpIdentityLoaderDecorator } from "~/http/HttpIdentityLoaderDecorator.js";

function setup(establishError?: Error) {
    const container = new Container();
    container.register(RawAuthTokenImpl).inSingletonScope();

    let establishCalled = false;
    container.registerInstance(RequestIdentityLoader, {
        async establish() {
            establishCalled = true;
            if (establishError) {
                throw establishError;
            }
        }
    });

    let routed = false;
    container.registerInstance(HttpRouteDispatcher, {
        async route() {
            routed = true;
            return { statusCode: 200, body: {} };
        }
    });
    container.registerDecorator(HttpIdentityLoaderDecorator);

    const router = container.resolve(HttpRouteDispatcher);

    return {
        run: async (headers: Record<string, string>, method = "POST", path = "/graphql") => {
            const request: IHttpRequest = {
                method,
                path,
                headers,
                query: {},
                pathParameters: {},
                body: {}
            };
            return router.route(request);
        },
        token: () => container.resolve(RawAuthToken).get(),
        establishCalled: () => establishCalled,
        routed: () => routed
    };
}

describe("HttpIdentityLoaderDecorator", () => {
    // Header precedence and cookie decoding are `extractAuthToken`'s; see its tests. These check
    // that the decorator hands it the request's method and path, and lets the request through.
    it("puts the token from a header into RawAuthToken, loads identity, then routes", async () => {
        const t = setup();
        await t.run({ authorization: "Bearer from-authorization" });

        expect(t.token()).toBe("from-authorization");
        expect(t.establishCalled()).toBe(true);
        expect(t.routed()).toBe(true);
    });

    it("puts the token from the wby-id-token cookie into RawAuthToken for a private file", async () => {
        const t = setup();
        await t.run({ cookie: "theme=dark; wby-id-token=abc" }, "GET", "/private/file.png");

        expect(t.token()).toBe("abc");
        expect(t.routed()).toBe(true);
    });

    it("ignores the wby-id-token cookie on a GraphQL request", async () => {
        const t = setup();
        await t.run({ cookie: "wby-id-token=abc" });

        expect(t.token()).toBeNull();
        expect(t.routed()).toBe(true);
    });

    describe("refusing a request because of the WCP project status", () => {
        const message = { type: "red" as const, text: "Your license expired." };

        it("answers 503 when the project is shut down", async () => {
            const feature = { enabled: false, options: { message } };
            const status = ProjectStatus.fromFeature(feature);
            const t = setup(new ProjectShutDownError(status));

            const response = await t.run({});

            expect(response).toEqual({
                statusCode: 503,
                headers: { "content-type": "application/json" },
                body: {
                    message: "This project has been shut down.",
                    code: "Wcp/ProjectStatus/ShutDown",
                    data: { state: "shutDown", message }
                }
            });
            expect(t.routed()).toBe(false);
        });

        it("answers 403 when logins are blocked", async () => {
            const feature = { enabled: true, options: { message, loginBlocked: true } };
            const status = ProjectStatus.fromFeature(feature);
            const t = setup(new ProjectLoginBlockedError(status));

            const response = await t.run({});

            expect(response.statusCode).toBe(403);
            expect(response.body).toEqual({
                message: "Logging in to this project has been blocked.",
                code: "Wcp/ProjectStatus/LoginBlocked",
                data: { state: "loginBlocked", message }
            });
            expect(t.routed()).toBe(false);
        });
    });
});
