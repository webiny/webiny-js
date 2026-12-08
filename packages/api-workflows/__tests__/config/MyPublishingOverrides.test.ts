import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { AuthenticatedIdentity } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { createContextHandler } from "~tests/__helpers/handler.js";
import { FakeWorkflowSettings } from "~tests/__helpers/FakeWorkflowSettings.js";
import { GetWorkflowSettingsUseCase } from "~/features/settings/GetWorkflowSettings/index.js";
import { GetMyPublishingOverridesUseCase } from "~/features/config/GetMyPublishingOverrides/index.js";

describe("GetMyPublishingOverridesUseCase", () => {
    it("returns only the caller's rows, and none for an api key with a colliding id", async () => {
        const settings = new FakeWorkflowSettings();
        settings.publishingOverrides = [
            { userId: "u1", app: "cms", targets: ["article"] },
            { userId: "u1", app: "wb", targets: ["*"] },
            { userId: "u2", app: "cms", targets: ["*"] }
        ];
        const { context } = await createContextHandler({
            permissions: [{ name: "content.*" }],
            setup: container => {
                container.registerInstance(GetWorkflowSettingsUseCase, settings);
            }
        });
        const identityContext = context.container.resolve(IdentityContext);
        const useCase = context.container.resolve(GetMyPublishingOverridesUseCase);

        const mine = await identityContext.withIdentity(
            new AuthenticatedIdentity({ id: "u1", displayName: "U1", type: "admin" }),
            () => useCase.execute()
        );
        const key = await identityContext.withIdentity(
            new AuthenticatedIdentity({ id: "u1", displayName: "Key", type: "api-key" }),
            () => useCase.execute()
        );

        expect(mine.value).toEqual([
            { userId: "u1", app: "cms", targets: ["article"] },
            { userId: "u1", app: "wb", targets: ["*"] }
        ]);
        expect(key.value).toEqual([]);
    });
});
