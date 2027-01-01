import { afterEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { ProjectHosting } from "~/extensions/hosting/index.js";

describe("ProjectHosting", () => {
    afterEach(() => {
        vi.unstubAllEnvs();
    });

    it.each(["aws", "standalone", "cloudflare"])("reads %s", value => {
        vi.stubEnv("WEBINY_HOSTING_TYPE", value);

        const hosting = ProjectHosting.fromEnv();

        expect(hosting.type).toBe(value);
        expect(hosting.isAws()).toBe(value === "aws");
        expect(hosting.isStandalone()).toBe(value === "standalone");
        expect(hosting.isCloudflare()).toBe(value === "cloudflare");
    });

    it.each([undefined, ""])("is AWS when the variable is %j", value => {
        vi.stubEnv("WEBINY_HOSTING_TYPE", value);

        expect(ProjectHosting.fromEnv().isAws()).toBe(true);
    });

    it.each(["server", "AWS", "toString"])("refuses the unknown value %s", value => {
        vi.stubEnv("WEBINY_HOSTING_TYPE", value);

        expect(() => ProjectHosting.fromEnv()).toThrow(
            `Unknown hosting type "${value}" in WEBINY_HOSTING_TYPE. Valid hosting types: aws, standalone, cloudflare.`
        );
    });
});
