import { afterEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { RuntimeConfig } from "@webiny/app/features/runtimeConfig/index.js";
import { EnvConfig } from "@webiny/app/features/envConfig/index.js";
import { AdminStartupPresenter } from "~/base/AdminStartupPresenter.js";

const CONFIG = {
    WEBINY_ADMIN_API_URL: "https://api.example.com",
    WEBINY_ADMIN_DEPLOYMENT_ID: "abc123"
};

const ok = () => ({ ok: true, json: async () => CONFIG });
const notFound = () => ({ ok: false, status: 404 });

describe("AdminStartupPresenter", () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it("builds the container from config.json, and keeps the values only in it", async () => {
        const fetchMock = vi.fn().mockResolvedValue(ok());
        vi.stubGlobal("fetch", fetchMock);
        const presenter = new AdminStartupPresenter(undefined);

        expect(presenter.vm.status).toBe("loading");
        await presenter.start();

        expect(presenter.vm.status).toBe("ready");
        const container = presenter.vm.container!;
        const runtimeConfig = container.resolve(RuntimeConfig);
        const envConfig = container.resolve(EnvConfig);
        expect(runtimeConfig.get("WEBINY_ADMIN_DEPLOYMENT_ID")).toBe("abc123");
        expect(envConfig.get("graphqlApiUrl")).toBe("https://api.example.com/graphql");
        expect(Object.keys(window)).not.toContain("__WEBINY_CONFIG__");
    });

    it("fails without a container when config.json can't be loaded", async () => {
        vi.stubGlobal("fetch", vi.fn().mockResolvedValue(notFound()));
        vi.spyOn(console, "error").mockImplementation(() => undefined);
        const presenter = new AdminStartupPresenter(undefined);

        await presenter.start();

        expect(presenter.vm.status).toBe("failed");
        expect(presenter.vm.error).toBe("Loading /config.json failed with HTTP 404.");
        expect(presenter.vm.container).toBeUndefined();
    });

    it("starts on a retry once the file is there", async () => {
        const fetchMock = vi.fn().mockResolvedValueOnce(notFound()).mockResolvedValueOnce(ok());
        vi.stubGlobal("fetch", fetchMock);
        vi.spyOn(console, "error").mockImplementation(() => undefined);
        const presenter = new AdminStartupPresenter(undefined);

        await presenter.start();
        await presenter.start();

        expect(presenter.vm.status).toBe("ready");
        expect(presenter.vm.error).toBeUndefined();
    });
});
