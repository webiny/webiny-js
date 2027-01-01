import React from "react";
import type { ProjectSdkParamsService } from "@webiny/project/abstractions/index.js";
import { renderExtensions } from "@webiny/project/services/GetProjectConfigService/renderExtensions.js";
import { afterEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { SelfHostedAuth } from "~/SelfHostedAuth.js";

const sdkParams = { env: "dev" } as unknown as ProjectSdkParamsService.Params;

const renderConfig = () => {
    const Extensions = () => <SelfHostedAuth />;
    return renderExtensions({ Extensions, sdkParams });
};

describe("SelfHostedAuth per hosting type", () => {
    afterEach(() => {
        vi.unstubAllEnvs();
    });

    it.each(["standalone", "cloudflare"])("renders in a %s project", async hostingType => {
        vi.stubEnv("WEBINY_HOSTING_TYPE", hostingType);

        const config = await renderConfig();

        expect(config).toHaveProperty(["Project/SelfHostedAuth"]);
        expect(config).toHaveProperty(["Api/Extension"]);
    });

    it("is refused in an AWS project", async () => {
        vi.stubEnv("WEBINY_HOSTING_TYPE", "aws");

        await expect(renderConfig()).rejects.toThrow(
            `"Project/SelfHostedAuth" is only available in standalone and Cloudflare projects.`
        );
    });
});
