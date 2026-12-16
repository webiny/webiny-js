import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { useHandler } from "~tests/helpers/useHandler.js";
import { SettingsFieldRegistry } from "~/api/features/SettingsFieldRegistry/abstractions.js";
import { BaseUrlSettingsField } from "~/api/settingsFields/BaseUrlSettingsField.js";
import { TestModelTemplateSettingsField } from "~tests/helpers/settings.js";
import { TestTwoWildcardSettingsField } from "~tests/helpers/settings.js";
import type { Container } from "@webiny/di";

const getRegistry = async (register?: (container: Container) => void) => {
    const { container } = await useHandler({ register }).handle();
    return container.resolve(SettingsFieldRegistry);
};

describe("SettingsFieldRegistry", () => {
    it("finds the core fields", async () => {
        const registry = await getRegistry();
        expect(registry.find("baseUrl")?.key).toBe("baseUrl");
        expect(registry.find("trailingSlash")?.key).toBe("trailingSlash");
        expect(registry.find("nope")).toBeUndefined();
    });

    it("matches pattern fields", async () => {
        const registry = await getRegistry(container =>
            container.register(TestModelTemplateSettingsField)
        );
        expect(registry.find("cms.models.article.entryUrlTemplate")?.key).toBe(
            "cms.models.*.entryUrlTemplate"
        );
    });

    it("throws on duplicate field keys", async () => {
        await expect(
            getRegistry(container => container.register(BaseUrlSettingsField))
        ).rejects.toThrow('Duplicate navigation settings field "baseUrl".');
    });

    it("throws on field keys with more than one wildcard segment", async () => {
        await expect(
            getRegistry(container => container.register(TestTwoWildcardSettingsField))
        ).rejects.toThrow('Invalid navigation settings field key "cms.models.*.fields.*".');
    });
});
