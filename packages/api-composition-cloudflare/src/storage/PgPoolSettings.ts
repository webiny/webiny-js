import type { PgSettings } from "~/api/types.js";

const DEFAULT_MAX_CONNECTIONS = "5";

export class PgPoolSettings {
    /*
     * An open connection keeps an object loaded, so an idle pool must be able to close all of
     * them: a project can't set another minimum.
     */
    static withDefaults(settings: PgSettings): PgSettings {
        return {
            ...settings,
            WEBINY_PG_POOL_MAX: settings.WEBINY_PG_POOL_MAX || DEFAULT_MAX_CONNECTIONS,
            WEBINY_PG_POOL_MIN: "0"
        };
    }
}
