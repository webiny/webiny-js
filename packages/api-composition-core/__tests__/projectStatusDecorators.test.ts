import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { afterEach } from "vitest";
import { Container } from "@webiny/di";
import { HttpRouteDispatcher } from "@webiny/api-kernel-core";
import { HttpRouter } from "@webiny/api-kernel-core";
import type { IHttpRequest } from "@webiny/api-kernel-core";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { WcpLicenseLoader } from "@webiny/api-core/features/wcp/WcpLicenseLoader.js";
import { License } from "@webiny/wcp";
import { NullLicense } from "@webiny/wcp";
import type { DecryptedWcpProjectLicense } from "@webiny/wcp/types.js";
import { HttpProjectShutDownDecorator } from "~/http/HttpProjectShutDownDecorator.js";
import { HttpProjectLoginBlockedDecorator } from "~/http/HttpProjectLoginBlockedDecorator.js";

const message = { type: "red", text: "Your license expired." };

const useStatus = (status: unknown) => {
    WcpLicenseLoader.seed(
        License.fromLicenseDto({
            orgId: "org",
            projectId: "project",
            package: { features: { status } }
        } as unknown as DecryptedWcpProjectLicense)
    );
};

const request: IHttpRequest = {
    method: "POST",
    path: "/graphql",
    headers: {},
    query: {},
    pathParameters: {},
    body: {}
};

const ok = { statusCode: 200, body: {} };

function setupShutDown() {
    const container = new Container();
    container.registerInstance(HttpRouter, { route: async () => ok });
    container.registerDecorator(HttpProjectShutDownDecorator);
    return container.resolve(HttpRouter);
}

function setupLoginBlocked(identityType: string) {
    const container = new Container();
    container.registerInstance(IdentityContext, {
        getIdentity: () => ({ isAdmin: () => identityType === "admin" })
    } as unknown as IdentityContext.Interface);
    container.registerInstance(HttpRouteDispatcher, { route: async () => ok });
    container.registerDecorator(HttpProjectLoginBlockedDecorator);
    return container.resolve(HttpRouteDispatcher);
}

afterEach(() => {
    WcpLicenseLoader.seed(new NullLicense());
});

describe("HttpProjectShutDownDecorator", () => {
    it("answers 503 with the WCP message when the project is shut down", async () => {
        useStatus({ enabled: false, options: { message } });

        expect(await setupShutDown().route(request)).toEqual({
            statusCode: 503,
            headers: { "content-type": "application/json" },
            body: {
                message: "This project has been shut down.",
                code: "Wcp/ProjectStatus/ShutDown",
                data: { state: "shutDown", message }
            }
        });
    });

    it.each([
        ["an active project", { enabled: true, options: { message } }],
        ["a project with blocked logins", { enabled: true, options: { loginBlocked: true } }],
        ["a license without status", undefined]
    ])("lets the request through for %s", async (_name, status) => {
        useStatus(status);

        expect(await setupShutDown().route(request)).toBe(ok);
    });
});

describe("HttpProjectLoginBlockedDecorator", () => {
    it("answers 403 to an admin user when logins are blocked", async () => {
        useStatus({ enabled: true, options: { message, loginBlocked: true } });

        const response = await setupLoginBlocked("admin").route(request);

        expect(response.statusCode).toBe(403);
        expect(response.body).toEqual({
            message: "Logging in to this project has been blocked.",
            code: "Wcp/ProjectStatus/LoginBlocked",
            data: { state: "loginBlocked", message }
        });
    });

    it.each(["api-key", "anonymous"])(
        "lets a %s request through when logins are blocked",
        async identityType => {
            useStatus({ enabled: true, options: { message: null, loginBlocked: true } });

            expect(await setupLoginBlocked(identityType).route(request)).toBe(ok);
        }
    );

    it("lets an admin user through when logins are not blocked", async () => {
        useStatus({ enabled: true, options: { message } });

        expect(await setupLoginBlocked("admin").route(request)).toBe(ok);
    });
});
