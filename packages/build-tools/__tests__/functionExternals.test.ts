import { afterEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { createRsbuildConfig } from "../bundling/function/createRsbuildConfig.js";

const leavesOutAwsSdk = async (web = false) => {
    const config: any = await createRsbuildConfig({
        cwd: import.meta.dirname,
        enforceMaxBundleSize: false,
        web
    });
    const externals: RegExp[] = config.tools.rspack.externals;
    return externals.some(external => external.test("@aws-sdk/client-s3"));
};

describe("AWS SDK in function bundles", () => {
    afterEach(() => {
        vi.unstubAllEnvs();
    });

    it.each([
        ["aws", true],
        [undefined, true],
        ["standalone", false],
        ["cloudflare", false]
    ])("hosting type %s leaves it out: %s", async (hostingType, expected) => {
        vi.stubEnv("WEBINY_HOSTING_TYPE", hostingType);

        expect(await leavesOutAwsSdk()).toBe(expected);
    });

    it("is part of the Lambda web function's bundle", async () => {
        vi.stubEnv("WEBINY_HOSTING_TYPE", "aws");

        expect(await leavesOutAwsSdk(true)).toBe(false);
    });
});
