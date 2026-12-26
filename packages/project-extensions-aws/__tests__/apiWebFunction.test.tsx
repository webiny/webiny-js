import React from "react";
import { describe, expect, it } from "vitest";
import { renderExtensions } from "@webiny/project/services/GetProjectConfigService/renderExtensions.js";
import type { ProjectSdkParamsService } from "@webiny/project/abstractions/index.js";
import { ApiWebFunction } from "~/extensions/ApiWebFunction.js";

const sdkParams = { env: "dev" } as unknown as ProjectSdkParamsService.Params;

const renderConfig = async (children: React.ReactNode) => {
    const Extensions = () => <>{children}</>;
    return (await renderExtensions({ Extensions, sdkParams })) as Record<string, any>;
};

const envVar = (config: Record<string, any>, varName: string) => {
    const envVars: { varName: string; value: string }[] = config["Project/EnvVar"] ?? [];
    return envVars.find(envVar => envVar.varName === varName)?.value;
};

describe("<Infra.Api.WebFunction />", () => {
    // `render` gets the props as written, so `enabled` is `undefined` when it's left out, and
    // without a fallback the env var would read "undefined".
    it("writes the schema's default when enabled is left out", async () => {
        const config = await renderConfig(<ApiWebFunction />);

        expect(envVar(config, "WEBINY_API_WEB_FUNCTION")).toBe("true");
    });

    it("writes the value it is given", async () => {
        const enabled = await renderConfig(<ApiWebFunction enabled />);
        const disabled = await renderConfig(<ApiWebFunction enabled={false} />);

        expect(envVar(enabled, "WEBINY_API_WEB_FUNCTION")).toBe("true");
        expect(envVar(disabled, "WEBINY_API_WEB_FUNCTION")).toBe("false");
    });
});
