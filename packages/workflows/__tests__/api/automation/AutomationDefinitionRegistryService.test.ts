import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createContextHandler } from "~tests/api/__helpers/handler.js";
import { registerTestAutomation } from "~tests/api/__helpers/TestAutomationDefinition.js";
import { TEST_AUTOMATION_ID } from "~tests/api/__helpers/TestAutomationDefinition.js";
import { AutomationDefinitionRegistryService } from "~/api/features/automation/AutomationDefinitionRegistryService/index.js";

describe("AutomationDefinitionRegistryService", () => {
    it("is empty when no automation is registered (none ships)", async () => {
        const { context } = await createContextHandler();
        const registry = context.container.resolve(AutomationDefinitionRegistryService);

        expect(registry.list()).toEqual([]);
        expect(registry.get(TEST_AUTOMATION_ID)).toBeNull();
    });

    it("returns registered definitions by id, in registration order", async () => {
        const { context } = await createContextHandler({
            setup: container => {
                registerTestAutomation(container);
                registerTestAutomation(container, { id: "other-automation", name: "Other" });
            }
        });
        const registry = context.container.resolve(AutomationDefinitionRegistryService);

        expect(registry.list().map(definition => definition.id)).toEqual([
            TEST_AUTOMATION_ID,
            "other-automation"
        ]);
        expect(registry.get("other-automation")?.name).toBe("Other");
        expect(registry.get("unknown")).toBeNull();
    });

    it("returns the last registration per id and keeps its place in the list", async () => {
        const { context } = await createContextHandler({
            setup: container => {
                registerTestAutomation(container, { name: "Original" });
                registerTestAutomation(container, { id: "other-automation" });
                registerTestAutomation(container, { name: "Replacement" });
            }
        });
        const registry = context.container.resolve(AutomationDefinitionRegistryService);

        expect(registry.get(TEST_AUTOMATION_ID)?.name).toBe("Replacement");
        expect(registry.list().map(definition => definition.id)).toEqual([
            TEST_AUTOMATION_ID,
            "other-automation"
        ]);
    });
});
