/*
    The admin bundle's entry. It loads `/config.json` and only then imports the project's own entry
    (`apps/admin/src/index.tsx`, aliased as `__webiny_admin_entry__`).

    `config.json` holds every `REACT_APP_*` and `WEBINY_ADMIN_*` value: the API URL, the Cognito
    ids, the deployment id. None of them are baked into the bundle, so one build can run on any
    environment. `webiny build` writes the file next to the bundle, `webiny watch` serves it, and
    whatever serves a build can replace it with another environment's values.

    The app reads the values through the `RuntimeConfig` abstraction in @webiny/app, which takes
    them from `window.__WEBINY_CONFIG__`. The admin's root container is created when its module is
    imported, which is why the file has to be loaded before the import, not inside the app.
*/

const RUNTIME_CONFIG_PATH = "/config.json";

const loadRuntimeConfig = async () => {
    // `no-store`: the file changes on every deploy while the URL stays the same.
    const response = await fetch(RUNTIME_CONFIG_PATH, { cache: "no-store" });
    if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
    }
    return response.json();
};

/*
    Without the file the admin can't know its API URL or its identity provider settings, so it
    doesn't start. A screen that names the file is easier to act on than a login that fails later.
*/
const showLoadError = error => {
    const root = document.getElementById("root") || document.body;
    const container = document.createElement("div");
    container.style.cssText = "font-family: sans-serif; max-width: 560px; margin: 80px auto;";

    const title = document.createElement("h1");
    title.style.cssText = "font-size: 20px;";
    title.textContent = "The Admin app could not load its configuration";

    const message = document.createElement("p");
    message.textContent = `Loading ${RUNTIME_CONFIG_PATH} failed (${error.message}). The file has to be served next to index.html.`;

    const retry = document.createElement("button");
    retry.textContent = "Retry";
    retry.addEventListener("click", () => window.location.reload());

    container.append(title, message, retry);
    root.replaceChildren(container);
};

const start = async () => {
    let config;
    try {
        config = await loadRuntimeConfig();
    } catch (error) {
        console.error(`Could not load ${RUNTIME_CONFIG_PATH}.`, error);
        showLoadError(error);
        return;
    }

    window.__WEBINY_CONFIG__ = config;
    await import("__webiny_admin_entry__");
};

start();
