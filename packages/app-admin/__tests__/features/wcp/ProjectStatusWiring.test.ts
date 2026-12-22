import { afterEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { AdminStartupPresenter } from "~/base/AdminStartupPresenter.js";
import { ProjectStatusPresenterFeature } from "~/presentation/projectStatus/feature.js";

const CONFIG = { WEBINY_ADMIN_API_URL: "https://api.example.com" };

const SHUT_DOWN_BODY = {
    message: "This project has been shut down.",
    code: "Wcp/ProjectStatus/ShutDown",
    data: { state: "shutDown", message: { type: "red", text: "Your plan has ended." } }
};

describe("Project status wiring", () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it("shows the shut down screen once the admin's GraphQL client gets a 503", async () => {
        const fetchConfig = vi.fn().mockResolvedValue({ ok: true, json: async () => CONFIG });
        vi.stubGlobal("fetch", fetchConfig);
        const startup = new AdminStartupPresenter(undefined);
        await startup.start();
        const container = startup.vm.container!;

        const fetchShutDown = vi.fn().mockResolvedValue({
            status: 503,
            json: async () => SHUT_DOWN_BODY
        });
        vi.stubGlobal("fetch", fetchShutDown);
        const client = container.resolve(MainGraphQLClient);
        const { presenter } = ProjectStatusPresenterFeature.resolve(container);

        await expect(client.execute({ query: "query IsInstalled { a }" })).rejects.toMatchObject({
            code: "Wcp/ProjectStatus/ShutDown"
        });

        expect(presenter.vm.screen).toMatchObject({
            state: "shutDown",
            message: "Your plan has ended."
        });
    });
});
