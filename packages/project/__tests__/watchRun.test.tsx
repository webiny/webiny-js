import React from "react";
import { afterEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { ProjectSdkParamsService } from "~/abstractions/index.js";
import type { ExtensionDto } from "~/abstractions/models/index.js";
import type { IProjectConfigDto } from "~/abstractions/models/index.js";
import { EnvVar } from "~/extensions/EnvVar.js";
import { WatchIs } from "~/extensions/infra/Watch.js";
import { WatchIsNot } from "~/extensions/infra/Watch.js";
import { renderExtensions } from "~/services/GetProjectConfigService/renderExtensions.js";
import { WATCH_RUN_ENV_VAR } from "~/utils/watchRun.js";
import { markWatchRun } from "~/utils/watchRun.js";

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
    afterEach(() => {
        delete process.env[WATCH_RUN_ENV_VAR];
    });

    it("marks a run as watch only when the command is watch", () => {
        markWatchRun(["build", "api"]);
        expect(process.env[WATCH_RUN_ENV_VAR]).toBeUndefined();

        markWatchRun(["serve"]);
        expect(process.env[WATCH_RUN_ENV_VAR]).toBeUndefined();

        markWatchRun(["--debug", "watch", "api"]);
        expect(process.env[WATCH_RUN_ENV_VAR]).toBe("true");
    });

    it("renders <Infra.Watch.IsNot> outside webiny watch", async () => {
        markWatchRun(["build", "api"]);
        expect(await renderedVarNames()).toEqual(["NOT_UNDER_WATCH"]);
    });

    it("renders <Infra.Watch.Is> under webiny watch", async () => {
        markWatchRun(["watch"]);
        expect(await renderedVarNames()).toEqual(["UNDER_WATCH"]);
    });
});
