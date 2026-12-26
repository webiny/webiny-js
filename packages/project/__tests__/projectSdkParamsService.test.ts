import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { ProjectSdkParamsService } from "~/abstractions/index.js";
import { DefaultProjectSdkParamsService } from "~/services/ProjectSdkParamsService/ProjectSdkParamsService.js";

describe("DefaultProjectSdkParamsService", () => {
    it("keeps the watch flag it is given", () => {
        const service = new DefaultProjectSdkParamsService();
        const params = {
            cwd: "/project",
            watch: true
        } as unknown as ProjectSdkParamsService.Params;

        service.set(params);

        expect(service.get()).toMatchObject({ watch: true });
    });
});
