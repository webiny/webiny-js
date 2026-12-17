import React from "react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { renderExtensions } from "@webiny/project/services/GetProjectConfigService/renderExtensions.js";
import type { ProjectSdkParamsService } from "@webiny/project/abstractions/index.js";
import { ActivityLog } from "~/ActivityLog.js";

const sdkParams = { env: "dev" } as unknown as ProjectSdkParamsService.Params;

const extensionSources = (config: Record<string, unknown>, type: string): string[] => {
    const value = config[type];
    const extensions: { src: string }[] = [];
    if (Array.isArray(value)) {
        extensions.push(...value);
    } else if (value) {
        extensions.push(value as { src: string });
    }

    return extensions.map(extension => {
        const parts = extension.src.split("/");
        return parts.slice(-2).join("/");
    });
};

describe("<ActivityLog />", () => {
    it("adds its API and Admin extensions to the project", async () => {
        const Extensions = () => <ActivityLog />;
        const config: Record<string, unknown> = await renderExtensions({ Extensions, sdkParams });

        expect(extensionSources(config, "Api/Extension")).toEqual(["api/Extension.js"]);
        expect(extensionSources(config, "Admin/Extension")).toEqual(["admin/Extension.js"]);
    });
});
