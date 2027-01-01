import React from "react";
import { afterEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { ExtensionDto } from "~/abstractions/models/index.js";
import type { IProjectConfigDto } from "~/abstractions/models/index.js";
import type { ProjectSdkParamsService } from "~/abstractions/index.js";
import { EnvVar } from "~/extensions/EnvVar.js";
import { IsLocalDev } from "~/extensions/infra/IsLocalDev.js";
import { IsNotLocalDev } from "~/extensions/infra/IsNotLocalDev.js";
import { renderExtensions } from "~/services/GetProjectConfigService/renderExtensions.js";
import { DefaultProjectSdkParamsService } from "~/services/ProjectSdkParamsService/ProjectSdkParamsService.js";

const asArray = (value: ExtensionDto | ExtensionDto[] | undefined): ExtensionDto[] => {
    if (Array.isArray(value)) {
        return value;
    }
    if (value) {
        return [value];
    }
    return [];
};

const renderedVarNames = async (watch?: boolean) => {
    const Extensions = () => (
        <>
            <IsLocalDev>
                <EnvVar varName="UNDER_WATCH" value="1" />
            </IsLocalDev>
            <IsNotLocalDev>
                <EnvVar varName="NOT_UNDER_WATCH" value="1" />
            </IsNotLocalDev>
        </>
    );
    const sdkParams = { env: "dev", watch } as unknown as ProjectSdkParamsService.Params;
    const config: IProjectConfigDto = await renderExtensions({ Extensions, sdkParams });
    return asArray(config["Project/EnvVar"]).map(ext => ext.varName);
};

describe("local development", () => {
    const originalHostingType = process.env.WEBINY_HOSTING_TYPE;

    afterEach(() => {
        if (originalHostingType === undefined) {
            delete process.env.WEBINY_HOSTING_TYPE;
        } else {
            process.env.WEBINY_HOSTING_TYPE = originalHostingType;
        }
    });

    it("renders <Infra.IsNotLocalDev> outside webiny watch", async () => {
        process.env.WEBINY_HOSTING_TYPE = "standalone";
        expect(await renderedVarNames()).toEqual(["NOT_UNDER_WATCH"]);
    });

    it("renders <Infra.IsLocalDev> under webiny watch", async () => {
        process.env.WEBINY_HOSTING_TYPE = "standalone";
        expect(await renderedVarNames(true)).toEqual(["UNDER_WATCH"]);
    });

    it("renders <Infra.IsLocalDev> for a watch run stored in the SDK params", async () => {
        process.env.WEBINY_HOSTING_TYPE = "standalone";
        const paramsService = new DefaultProjectSdkParamsService();
        const watchRunParams = { cwd: "/project", watch: true } as ProjectSdkParamsService.Params;
        paramsService.set(watchRunParams);
        const storedParams = paramsService.get();
        expect(await renderedVarNames(storedParams.watch)).toEqual(["UNDER_WATCH"]);
    });

    it("renders in a Cloudflare project", async () => {
        process.env.WEBINY_HOSTING_TYPE = "cloudflare";
        expect(await renderedVarNames(true)).toEqual(["UNDER_WATCH"]);
        expect(await renderedVarNames()).toEqual(["NOT_UNDER_WATCH"]);
    });

    it("refuses to render in an AWS project", async () => {
        process.env.WEBINY_HOSTING_TYPE = "aws";
        await expect(renderedVarNames()).rejects.toThrow("Infra.IsLocalDev");
    });
});
