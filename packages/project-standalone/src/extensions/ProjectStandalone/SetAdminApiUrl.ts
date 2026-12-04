import { API_PREFIX } from "../../serve/devProxy/constants.js";

/**
 * Standalone hosting-type counterpart to the `WEBINY_ADMIN_API_URL` that project-aws reads from the
 * API stack output. Defaults to `/api`, which the admin resolves against its own origin: that is
 * where `webiny watch` and `webiny serve` put the api behind their proxy, and where a reverse proxy
 * in front of a deployed admin can put it too. An admin built that way runs on any domain.
 *
 * A value already in the environment wins, so an API on another domain is one env var at build
 * time. Runs as a before-build/watch hook, after webiny.config's env vars are applied, so it only
 * fills in what neither the environment nor the config set.
 */
export const setAdminApiUrl = (): void => {
    if (process.env.WEBINY_ADMIN_API_URL) {
        return;
    }

    process.env.WEBINY_ADMIN_API_URL = API_PREFIX;
};
