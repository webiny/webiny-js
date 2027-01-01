import { Container } from "@webiny/di";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { BuildParam } from "@webiny/api-core/features/buildParams/index.js";
import { BuildParams } from "@webiny/api-core/features/buildParams/index.js";
import { BuildParamsFeature } from "@webiny/api-core/features/buildParams/feature.js";
import { registerSchemaCacheLimit } from "~/api/registerSchemaCacheLimit.js";

const KEY = "CmsSchemaCacheMaxModels";

const createRoot = (): Container => {
    const root = new Container();
    BuildParamsFeature.register(root);
    return root;
};

describe("registerSchemaCacheLimit", () => {
    it("keeps schemas of up to 100 models", () => {
        const root = createRoot();
        registerSchemaCacheLimit(root);
        expect(root.resolve(BuildParams).get(KEY)).toBe(100);
    });

    it("leaves the project's own limit alone", () => {
        const root = createRoot();
        root.registerInstance(BuildParam, { key: KEY, value: "300" });
        registerSchemaCacheLimit(root);
        expect(root.resolve(BuildParams).get(KEY)).toBe("300");
    });
});
