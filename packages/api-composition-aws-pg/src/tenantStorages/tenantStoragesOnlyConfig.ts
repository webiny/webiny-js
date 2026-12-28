import type { CreateWebinyApiHandlerConfig as BaseConfig } from "@webiny/api-composition-aws";
import {
    registerAwsPgTenantStorages,
    type CreateAwsPgTenantStoragesOptions
} from "./createAwsPgTenantStorages.js";

export interface CreateAwsPgTenantStoragesApiHandlerConfig
    extends Pick<BaseConfig, "extensions">, CreateAwsPgTenantStoragesOptions {}

/**
 * The storage half of the composition with no main storage: every storage is a tenant storage the
 * deploy declares, and the one marked with `default` holds root and every tenant's record. It runs
 * on its own entry's settings; the function's `WEBINY_PG_*` connection settings are never read.
 * Shared by the buffered, streaming and web function entry points so they cannot drift.
 */
export function tenantStoragesOnlyConfig(
    config: CreateAwsPgTenantStoragesApiHandlerConfig
): Pick<BaseConfig, "extensions" | "registerRootStorage"> {
    const { extensions, ...options } = config;
    return {
        extensions,
        registerRootStorage: container => {
            return registerAwsPgTenantStorages(container, { ...options, mainStorage: false });
        }
    };
}
