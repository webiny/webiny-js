import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createContextHandler } from "~tests/__helpers/handler.js";
import { FakeWorkflowSettings } from "~tests/__helpers/FakeWorkflowSettings.js";
import { GetWorkflowSettingsUseCase } from "~/features/settings/GetWorkflowSettings/index.js";
import { PublishingOverridePolicy } from "~/features/settings/PublishingOverridePolicy/index.js";

const createPolicy = async (settings: FakeWorkflowSettings) => {
    const { context } = await createContextHandler({
        setup: container => {
            container.registerInstance(GetWorkflowSettingsUseCase, settings);
        }
    });
    return context.container.resolve(PublishingOverridePolicy);
};

describe("PublishingOverridePolicy", () => {
    it("answers per user", async () => {
        const settings = new FakeWorkflowSettings();
        settings.publishingOverrides = [{ userId: "u1", app: "cms", targets: ["article"] }];
        const policy = await createPolicy(settings);

        const article = await policy.canForcePublish({ namespace: "cms.article", userId: "u1" });
        const product = await policy.canForcePublish({ namespace: "cms.product", userId: "u1" });
        const page = await policy.canForcePublish({ namespace: "wb.page", userId: "u1" });
        const other = await policy.canForcePublish({ namespace: "cms.article", userId: "u2" });

        expect(article.value).toBe(true);
        expect(product.value).toBe(false);
        expect(page.value).toBe(false);
        expect(other.value).toBe(false);
    });

    it("fails when the settings cannot be read", async () => {
        const settings = new FakeWorkflowSettings();
        settings.failuresLeft = 1;
        const policy = await createPolicy(settings);

        const result = await policy.canForcePublish({ namespace: "cms.article", userId: "u1" });

        expect(result.isFail()).toBe(true);
        expect(result.error.code).toBe("Workflows/Settings/Persistence");
    });
});
