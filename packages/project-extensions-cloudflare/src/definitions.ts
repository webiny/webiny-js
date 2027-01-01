import type { ExtensionDefinitionModel } from "@webiny/project/extensions/index.js";
import { CloudflarePostgres } from "./extensions/index.js";
import { CloudflareTenantStorage } from "./extensions/index.js";

export default [
    CloudflarePostgres.def,
    CloudflareTenantStorage.def
] as unknown as ExtensionDefinitionModel<any>[];
