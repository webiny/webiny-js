import { describe, it, expect } from "vitest";
import { License } from "~/License.js";
import { NullLicense } from "~/NullLicense.js";
import { ProjectStatus } from "~/ProjectStatus.js";
import type { DecryptedWcpProjectLicense } from "~/types.js";

const licenseWithStatus = (status: unknown) =>
    License.fromLicenseDto({
        orgId: "org",
        projectId: "project",
        package: { features: { status } }
    } as unknown as DecryptedWcpProjectLicense);

describe("ProjectStatus.fromLicense", () => {
    it.each([
        ["no license", new NullLicense()],
        ["a license without the status feature", licenseWithStatus(undefined)],
        ["an enabled project", licenseWithStatus({ enabled: true, options: { message: null } })]
    ])("is active with %s", (_name, license) => {
        expect(ProjectStatus.fromLicense(license).state).toBe("active");
    });

    it("is loginBlocked when loginBlocked is true", () => {
        const license = licenseWithStatus({
            enabled: true,
            options: { message: null, loginBlocked: true }
        });

        expect(ProjectStatus.fromLicense(license).state).toBe("loginBlocked");
    });

    it("is shutDown when the project is disabled, even with loginBlocked set", () => {
        const license = licenseWithStatus({
            enabled: false,
            options: { message: null, loginBlocked: true }
        });

        expect(ProjectStatus.fromLicense(license).state).toBe("shutDown");
    });

    it("reads the message in any state", () => {
        const message = { type: "yellow", text: "Your license expired." };
        const license = licenseWithStatus({ enabled: true, options: { message } });

        expect(ProjectStatus.fromLicense(license).toDto()).toEqual({ state: "active", message });
    });

    it.each([
        ["an unknown type", { type: "blue", text: "Hello" }],
        ["an empty text", { type: "red", text: "  " }],
        ["the old `value` field", { type: "red", value: "Hello" }]
    ])("ignores a message with %s", (_name, message) => {
        const license = licenseWithStatus({ enabled: true, options: { message } });

        expect(ProjectStatus.fromLicense(license).message).toBeNull();
    });
});

describe("ProjectStatus.fromDto", () => {
    it("reads back what toDto wrote", () => {
        const dto = { state: "shutDown", message: { type: "red", text: "Shut down." } };

        expect(ProjectStatus.fromDto(dto)?.toDto()).toEqual(dto);
    });

    it.each([null, "shutDown", { state: "paused" }, { code: "X" }])("is null for %j", value => {
        expect(ProjectStatus.fromDto(value)).toBeNull();
    });
});
