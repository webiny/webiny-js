import { describe, expect, it } from "vitest";
import { Container } from "@webiny/di";
import { GatewayError } from "@webiny/app/errors/index.js";
import type { DeviceAuthorizationDto } from "~/admin/domain/types.js";
import { DeviceAuthorizationGateway } from "~/admin/features/deviceAuthorizations/abstractions.js";
import { DeviceAuthorizationsFeature } from "~/admin/features/deviceAuthorizations/feature.js";
import { DevicePresenterFeature } from "~/admin/presentation/device/feature.js";
import { registerAdminFakes } from "./helpers/registerAdminFakes.js";

const DEVICE_LOGIN: DeviceAuthorizationDto = {
    userCode: "BDFG-HJKL",
    clientId: "4f3c2a1b0e9d8c7b6a5f4e3d2c1b0a99",
    clientName: "Codex",
    clientRegistration: "dynamic",
    clientLogoUri: null,
    clientUri: null,
    tenant: { id: "root", name: "Root" },
    tenants: [
        { id: "root", name: "Root" },
        { id: "acme", name: "Acme" }
    ],
    expiresAt: "2026-12-07T10:10:00.000Z"
};

const notFound = (userCode: string) => {
    return new GatewayError({
        code: "OAuth/DeviceAuthorization/NotFound",
        message:
            "No login is waiting for this code. Check the code, or start the login again on the device.",
        data: { userCode }
    });
};

// The API: one device login waiting for `BDFG-HJKL`, typed in any form.
const setup = () => {
    const calls: string[] = [];
    let waiting = true;

    const container = new Container();
    DeviceAuthorizationsFeature.register(container);
    DevicePresenterFeature.register(container);
    const fakes = registerAdminFakes(container);

    const isWaitingFor = (userCode: string) => {
        return waiting && userCode.toUpperCase().replace(/[^A-Z]/g, "") === "BDFGHJKL";
    };

    container.registerInstance(DeviceAuthorizationGateway, {
        get: async userCode => {
            calls.push(`get ${userCode}`);
            if (!isWaitingFor(userCode)) {
                throw notFound(userCode);
            }
            return DEVICE_LOGIN;
        },
        approve: async (userCode, tenants) => {
            calls.push(`approve ${userCode} in ${tenants.join(",")}`);
            if (!isWaitingFor(userCode)) {
                throw notFound(userCode);
            }
            waiting = false;
            return { userCode, status: "approved" };
        },
        deny: async userCode => {
            calls.push(`deny ${userCode}`);
            waiting = false;
            return { userCode, status: "denied" };
        }
    });

    const { presenter } = DevicePresenterFeature.resolve(container);
    const expireLogin = () => {
        waiting = false;
    };
    return { presenter, calls, fakes, expireLogin };
};

describe("DevicePresenter", () => {
    it("asks for the code when the page is opened without one", async () => {
        const { presenter, calls } = setup();
        await presenter.init(undefined);

        expect(presenter.vm.status).toBe("enterCode");
        expect(presenter.vm.canSubmitCode).toBe(false);
        expect(calls).toEqual([]);
    });

    it("accepts a typed code and shows the consent for the waiting login", async () => {
        const { presenter } = setup();
        await presenter.init(undefined);

        presenter.setUserCode("  bdfg-hjkl ");
        expect(presenter.vm.canSubmitCode).toBe(true);
        await presenter.submitCode();

        expect(presenter.vm.status).toBe("consent");
        expect(presenter.vm.consent).toMatchObject({
            clientName: "Codex",
            clientLogoUri: null,
            statement: "Codex will be able to do everything you can do in Root.",
            details: "Make sure the device shows BDFG-HJKL."
        });
    });

    it("looks the code up right away when the link has it", async () => {
        const { presenter } = setup();
        await presenter.init("BDFG-HJKL");

        expect(presenter.vm.status).toBe("consent");
    });

    it("keeps a mistyped code in the field with the error, so it can be fixed", async () => {
        const { presenter } = setup();
        await presenter.init("BDFG-XXXX");

        expect(presenter.vm.status).toBe("enterCode");
        expect(presenter.vm.userCode).toBe("BDFG-XXXX");
        expect(presenter.vm.error).toBe(
            "No login is waiting for this code. Check the code, or start the login again on the device."
        );

        presenter.setUserCode("BDFG-HJKL");
        expect(presenter.vm.error).toBeNull();
    });

    it("on Allow, approves the waiting login and tells the person to go back to the device", async () => {
        const { presenter, calls, fakes } = setup();
        await presenter.init("BDFG-HJKL");
        await presenter.allow();

        expect(calls).toEqual(["get BDFG-HJKL", "approve BDFG-HJKL in root"]);
        expect(presenter.vm.status).toBe("approved");
        expect(presenter.vm.doneMessage).toBe(
            "Codex is connected to Root. Go back to your device: it finishes logging in on its own."
        );
        // The device polls for its tokens: the browser stays in Admin.
        expect(fakes.leftTo).toEqual([]);
    });

    it("on Deny, denies the login", async () => {
        const { presenter, calls } = setup();
        await presenter.init("BDFG-HJKL");
        await presenter.deny();

        expect(calls).toEqual(["get BDFG-HJKL", "deny BDFG-HJKL"]);
        expect(presenter.vm.status).toBe("denied");
        expect(presenter.vm.doneMessage).toBe(
            "You denied Codex. The device stops waiting for this login."
        );
    });

    it("goes back to the code field when the login expired before Allow", async () => {
        const { presenter, expireLogin } = setup();
        await presenter.init("BDFG-HJKL");
        expireLogin();
        await presenter.allow();

        expect(presenter.vm.status).toBe("enterCode");
        expect(presenter.vm.error).toContain("No login is waiting for this code.");
    });

    it("approves the device in every tenant ticked, and names them when it's done", async () => {
        const { presenter, calls, fakes } = setup();
        await presenter.init("bdfg-hjkl");

        presenter.selectTenants(["root", "acme"]);
        expect(presenter.vm.consent?.statement).toBe(
            "Codex will be able to do everything you can do in Root and Acme."
        );
        await presenter.allow();

        expect(calls).toEqual(["get bdfg-hjkl", "approve BDFG-HJKL in root,acme"]);
        expect(presenter.vm.doneMessage).toBe(
            "Codex is connected to Root and Acme. Go back to your device: it finishes logging in on its own."
        );
        expect(fakes.tenantSwitches).toEqual([]);
    });

    it("disables Allow while no tenant is ticked", async () => {
        const { presenter, calls } = setup();
        await presenter.init("BDFG-HJKL");

        presenter.selectTenants([]);
        expect(presenter.vm.consent?.canAllow).toBe(false);
        await presenter.allow();

        expect(calls).toEqual(["get BDFG-HJKL"]);
    });

    it("starts over for another device", async () => {
        const { presenter } = setup();
        await presenter.init("BDFG-HJKL");
        await presenter.allow();

        presenter.startOver();

        expect(presenter.vm.status).toBe("enterCode");
        expect(presenter.vm.userCode).toBe("");
        expect(presenter.vm.doneMessage).toBeNull();
    });
});
