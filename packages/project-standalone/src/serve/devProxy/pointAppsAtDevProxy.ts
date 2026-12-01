import { API_PREFIX } from "./constants.js";

/**
 * Tells the admin to talk to the api through the proxy rather than directly.
 *
 * Only `watch` calls this. `serve` runs what `webiny build` already produced, so the admin bundle's
 * API URL was fixed back then and nothing set now can move it.
 *
 * Call before `projectSdk.watch()`. webiny.config has already been evaluated by the time a command
 * handler runs, but it is rendered once per distinct render args, and the app-scoped renders
 * (`{ app: "api" }`, `{ app: "admin" }`) happen inside that call — after this.
 */
export function pointAppsAtDevProxy(): void {
    // Relative on purpose. The admin bundle resolves it against the page origin at runtime, so the
    // same build works on localhost, on a portless domain like https://wby6.localhost, and behind a
    // real reverse proxy — without knowing any of them at build time.
    //
    // Overwritten rather than filled in: a project that renders `<Admin.ApiUrl>` had it written by
    // `applyEnvVars` during the bootstrap config render, so filling blanks would never win. Same thing AWS does
    // in `SetAdminEnvVarsBeforeWatch`, where the real URL is only knowable at watch time from stack
    // output. While the proxy is on it owns these URLs; `--no-proxy` is the way out.
    process.env.WEBINY_ADMIN_API_URL = API_PREFIX;

    // The websocket URL too. The admin would otherwise derive it from the API URL and land in the
    // right place anyway, but only when nothing else sets it: `<Admin.WebsocketsUrl>` takes priority
    // when present, and a project that pins it to a port (the obvious thing to write) would point the
    // socket somewhere the proxy isn't. It is the full socket URL, so it carries the `/ws` path the
    // api takes upgrades on (`WEBSOCKETS_PATH` in @webiny/api-websockets-standalone).
    process.env.WEBINY_ADMIN_WS_API_URL = `${API_PREFIX}/ws`;

    // The api's own URLs (`WEBINY_API_URL`, `WEBINY_ADMIN_URL`) are not set here: `spawnApiServer`
    // points the api at the proxy itself, for `watch` and `serve` alike.
}
