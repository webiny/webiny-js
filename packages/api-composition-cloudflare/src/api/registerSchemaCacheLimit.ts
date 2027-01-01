import type { Container } from "@webiny/di";
import { BuildParam } from "@webiny/api-core/features/buildParams/index.js";
import { BuildParams } from "@webiny/api-core/features/buildParams/index.js";
import { CmsSchemaCacheLimit } from "@webiny/api-headless-cms/domain/schemaCache/CmsSchemaCacheLimit.js";

// An object has 128 MB. The default on other hosting types, 1,000 models, takes about 200 MB.
const MAX_MODELS = 100;

export function registerSchemaCacheLimit(root: Container): void {
    const configured = root.resolve(BuildParams).get(CmsSchemaCacheLimit.BUILD_PARAM);
    if (configured !== null) {
        return;
    }
    root.registerInstance(BuildParam, { key: CmsSchemaCacheLimit.BUILD_PARAM, value: MAX_MODELS });
}
