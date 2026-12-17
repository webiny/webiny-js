import React from "react";
import { afterEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { ProjectSdkParamsService } from "~/abstractions/index.js";
import type { ExtensionDto } from "~/abstractions/models/index.js";
import type { IProjectConfigDto } from "~/abstractions/models/index.js";
import { EnvVar } from "~/extensions/EnvVar.js";
import { WatchIs } from "~/extensions/infra/WatchIs.js";
import { WatchIsNot } from "~/extensions/infra/WatchIsNot.js";
import { WATCH_RUN_ENV_VAR } from "~/extensions/infra/watchRunEnvVar.js";
import { getRenderCacheKey } from "~/services/GetProjectConfigService/getRenderCacheKey.js";
import { renderExtensions } from "~/services/GetProjectConfigService/renderExtensions.js";

const sdkParams = { env: "dev" } as unknown as ProjectSdkParamsService.Params;

const asArray = (value: ExtensionDto | ExtensionDto[] | undefined): ExtensionDto[] => {
    if (Array.isArray(value)) {
        return value;
    }
    if (value) {
        return [value];
    }
    return [];
};

// Renders a config with one env var in each branch, and returns the names that came out.
const renderedVarNames = async () => {
    const Extensions = () => (
        <>
            <WatchIs>
                <EnvVar varName="UNDER_WATCH" value="1" />
            </WatchIs>
            <WatchIsNot>
                <EnvVar varName="NOT_UNDER_WATCH" value="1" />
            </WatchIsNot>
        </>
    );
    const config: IProjectConfigDto = await renderExtensions({ Extensions, sdkParams });
    return asArray(config["Project/EnvVar"]).map(ext => ext.varName);
};

describe("watch run", () => {
    const originalHostingType = process.env.WEBINY_HOSTING_TYPE;

    afterEach(() => {
        delete process.env[WATCH_RUN_ENV_VAR];
        if (originalHostingType === undefined) {
            delete process.env.WEBINY_HOSTING_TYPE;
        } else {
            process.env.WEBINY_HOSTING_TYPE = originalHostingType;
        }
    });

    it("renders <Infra.Watch.IsNot> outside webiny watch", async () => {
        process.env.WEBINY_HOSTING_TYPE = "standalone";
        expect(await renderedVarNames()).toEqual(["NOT_UNDER_WATCH"]);
    });

    it("renders <Infra.Watch.Is> under webiny watch", async () => {
        process.env.WEBINY_HOSTING_TYPE = "standalone";
        process.env[WATCH_RUN_ENV_VAR] = "true";
        expect(await renderedVarNames()).toEqual(["UNDER_WATCH"]);
    });

    it("refuses to render in an AWS project", async () => {
        process.env.WEBINY_HOSTING_TYPE = "aws";
        await expect(renderedVarNames()).rejects.toThrow("Infra.Watch.Is");
    });

    // A config rendered for a watch run must not be served to a render outside one.
    it("gives a watch run its own render cache key", () => {
        const outside = getRenderCacheKey(undefined);
        process.env[WATCH_RUN_ENV_VAR] = "true";
        expect(getRenderCacheKey(undefined)).not.toBe(outside);
    });
});
