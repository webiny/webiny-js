import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Container } from "@webiny/di";
import { License } from "@webiny/wcp";
import { NullLicense } from "@webiny/wcp";
import type { DecryptedWcpProjectLicense } from "@webiny/wcp/types.js";
import type { ILicense } from "@webiny/wcp/types.js";
import { RequestIdentityLoader } from "~/features/requestContext/abstractions.js";
import { IdentityContext } from "~/features/security/IdentityContext/index.js";
import { WcpLicenseProvider } from "~/features/wcp/WcpLicenseProvider.js";
import { RequestIdentityLoaderWithProjectStatus } from "~/features/wcp/ProjectStatusGuard/index.js";
import { ProjectShutDownError } from "~/features/wcp/ProjectStatusGuard/index.js";
import { ProjectLoginBlockedError } from "~/features/wcp/ProjectStatusGuard/index.js";

const message = { type: "red", text: "Your license expired." };

const licenseWithStatus = (status: unknown): ILicense => {
    const dto = {
        orgId: "org",
        projectId: "project",
        package: { features: { status } }
    } as unknown as DecryptedWcpProjectLicense;
    return License.fromLicenseDto(dto);
};

function setup(license: ILicense, identityType: string) {
    const container = new Container();
    const steps: string[] = [];

    const licenseProvider: WcpLicenseProvider.Interface = { get: () => license };
    container.registerInstance(WcpLicenseProvider, licenseProvider);

    const identity = { isAdmin: () => identityType === "admin" };
    const identityContext = { getIdentity: () => identity } as unknown as IdentityContext.Interface;
    container.registerInstance(IdentityContext, identityContext);

    container.registerInstance(RequestIdentityLoader, {
        async establish() {
            steps.push("establish");
        }
    });
    container.registerDecorator(RequestIdentityLoaderWithProjectStatus);

    const loader = container.resolve(RequestIdentityLoader);
    return { establish: () => loader.establish(), steps };
}

describe("RequestIdentityLoaderWithProjectStatus", () => {
    it("refuses a shut-down project before it authenticates", async () => {
        const license = licenseWithStatus({ enabled: false, options: { message } });
        const t = setup(license, "api-key");

        const error = await t.establish().catch(e => e);

        expect(error).toBeInstanceOf(ProjectShutDownError);
        expect(error.code).toBe("Wcp/ProjectStatus/ShutDown");
        expect(error.data).toEqual({ state: "shutDown", message });
        expect(t.steps).toEqual([]);
    });

    it("refuses an admin user while logins are blocked", async () => {
        const status = { enabled: true, options: { message, loginBlocked: true } };
        const t = setup(licenseWithStatus(status), "admin");

        const error = await t.establish().catch(e => e);

        expect(error).toBeInstanceOf(ProjectLoginBlockedError);
        expect(error.data).toEqual({ state: "loginBlocked", message });
        expect(t.steps).toEqual(["establish"]);
    });

    it.each(["api-key", "anonymous"])("lets %s through while logins are blocked", async type => {
        const status = { enabled: true, options: { message: null, loginBlocked: true } };
        const t = setup(licenseWithStatus(status), type);

        await t.establish();

        expect(t.steps).toEqual(["establish"]);
    });

    it("lets an admin user through on an active project and without a license", async () => {
        const active = setup(licenseWithStatus({ enabled: true, options: { message } }), "admin");
        const none = setup(new NullLicense(), "admin");

        await active.establish();
        await none.establish();

        expect(active.steps).toEqual(["establish"]);
        expect(none.steps).toEqual(["establish"]);
    });
});
