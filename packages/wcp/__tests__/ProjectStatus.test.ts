import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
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

describe("License.getProjectStatus", () => {
    it.each([
        ["no license", new NullLicense()],
        ["a license without the status feature", licenseWithStatus(undefined)],
        ["an enabled project", licenseWithStatus({ enabled: true, options: { message: null } })]
    ])("is active with %s", (_name, license) => {
        expect(license.getProjectStatus().state).toBe("active");
    });

    it("is loginBlocked when loginBlocked is true", () => {
        const license = licenseWithStatus({
            enabled: true,
            options: { message: null, loginBlocked: true }
        });

        expect(license.getProjectStatus().state).toBe("loginBlocked");
    });

    it("is shutDown when the project is disabled, even with loginBlocked set", () => {
        const license = licenseWithStatus({
            enabled: false,
            options: { message: null, loginBlocked: true }
        });

        expect(license.getProjectStatus().state).toBe("shutDown");
    });

    it("reads the message in any state", () => {
        const message = { type: "yellow", text: "Your license expired." };
        const license = licenseWithStatus({ enabled: true, options: { message } });

        expect(license.getProjectStatus().toDto()).toEqual({ state: "active", message });
    });

    it.each([
        ["an unknown type", { type: "blue", text: "Hello" }],
        ["an empty text", { type: "red", text: "  " }],
        ["the old `value` field", { type: "red", value: "Hello" }]
    ])("ignores a message with %s", (_name, message) => {
        const license = licenseWithStatus({ enabled: true, options: { message } });

        expect(license.getProjectStatus().message).toBeNull();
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

describe("ProjectStatus.fromError", () => {
    it("reads a shut down error body", () => {
        const message = { type: "red", text: "Shut down." };
        const error = {
            message: "This project has been shut down.",
            code: ProjectStatus.SHUT_DOWN_CODE,
            data: { state: "shutDown", message }
        };

        expect(ProjectStatus.fromError(error)?.toDto()).toEqual({ state: "shutDown", message });
    });

    it("reads a login blocked error body", () => {
        const error = {
            code: ProjectStatus.LOGIN_BLOCKED_CODE,
            data: { state: "loginBlocked", message: null }
        };

        expect(ProjectStatus.fromError(error)?.toDto()).toEqual({
            state: "loginBlocked",
            message: null
        });
    });

    it("takes the state from the code when the data is missing", () => {
        const error = { code: ProjectStatus.SHUT_DOWN_CODE };

        expect(ProjectStatus.fromError(error)?.toDto()).toEqual({
            state: "shutDown",
            message: null
        });
    });

    it.each([
        null,
        "Wcp/ProjectStatus/ShutDown",
        new Error("Network error"),
        { code: "Security/Authentication/InvalidToken", data: { state: "shutDown" } }
    ])("is null for %j", value => {
        expect(ProjectStatus.fromError(value)).toBeNull();
    });
});
