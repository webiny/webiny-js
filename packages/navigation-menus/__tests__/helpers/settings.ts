import { z } from "zod";
import {
    NavigationNodeType,
    NavigationSettingsField
} from "@webiny/api-core/features/navigationMenus/index.js";
import type {
    NavigationMenuNode,
    NavigationOverridableSetting
} from "@webiny/api-core/features/navigationMenus/index.js";

export const templateValidateCalls: NavigationSettingsField.ValidateInput[][] = [];

class TestTemplateSettingsFieldImpl implements NavigationSettingsField.Interface {
    public readonly key = "test.template";
    public readonly label = "Test template";
    public readonly group = "Test";
    public readonly schema = z.string().startsWith("/");

    public async validate(
        inputs: NavigationSettingsField.ValidateInput[]
    ): Promise<NavigationSettingsField.Issue[]> {
        templateValidateCalls.push(inputs);
        return inputs.flatMap((input, index) =>
            input.value === "/same"
                ? [
                      {
                          index,
                          severity: "warning" as const,
                          code: "sameTemplate",
                          message: "Same template."
                      }
                  ]
                : []
        );
    }
}

export const TestTemplateSettingsField = NavigationSettingsField.createImplementation({
    implementation: TestTemplateSettingsFieldImpl,
    dependencies: []
});

class TestModelTemplateSettingsFieldImpl implements NavigationSettingsField.Interface {
    public readonly key = "cms.models.*.entryUrlTemplate";
    public readonly label = "Model entry URL template";
    public readonly group = "Test";
    public readonly schema = z.string();
}

export const TestModelTemplateSettingsField = NavigationSettingsField.createImplementation({
    implementation: TestModelTemplateSettingsFieldImpl,
    dependencies: []
});

class TestEntryTemplateSettingsFieldImpl implements NavigationSettingsField.Interface {
    public readonly key = "cms.entryUrlTemplate";
    public readonly label = "Entry URL template";
    public readonly group = "Test";
    public readonly schema = z.string();
}

export const TestEntryTemplateSettingsField = NavigationSettingsField.createImplementation({
    implementation: TestEntryTemplateSettingsFieldImpl,
    dependencies: []
});

class TestOverrideNodeTypeImpl implements NavigationNodeType.Interface {
    public readonly type = "testOverride";
    public readonly label = "Test override";
    public readonly languageAware = false;
    public readonly expands = false;
    public readonly dataSchema = z.object({ ref: z.string().optional() }).strict();
    public readonly overridableSettings: NavigationOverridableSetting[] = [
        { overrideKey: "template", settingKey: "test.template" },
        { overrideKey: "entryUrlTemplate", settingKey: "cms.entryUrlTemplate" }
    ];

    public titleRequired() {
        return false;
    }

    public allowsChildren() {
        return false;
    }

    public watchIds() {
        return [];
    }

    public async resolve(nodes: NavigationMenuNode[]) {
        return nodes.map(node => ({ nodeId: node.id, live: true }));
    }
}

export const TestOverrideNodeType = NavigationNodeType.createImplementation({
    implementation: TestOverrideNodeTypeImpl,
    dependencies: []
});
