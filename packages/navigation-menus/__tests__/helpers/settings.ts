import { z } from "zod";
import { BaseError } from "@webiny/feature/api";
import { NavigationNodeType } from "~/api/contracts/index.js";
import { NavigationSettingsField } from "~/api/contracts/index.js";
import type { NavigationMenuNode } from "~/api/contracts/index.js";
import type { NavigationOverridableSetting } from "~/api/contracts/index.js";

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
    public readonly label = "Model entry URL";
    public readonly group = "Test";
    public readonly schema = z.string();
}

export const TestModelTemplateSettingsField = NavigationSettingsField.createImplementation({
    implementation: TestModelTemplateSettingsFieldImpl,
    dependencies: []
});

class TestTwoWildcardSettingsFieldImpl implements NavigationSettingsField.Interface {
    public readonly key = "cms.models.*.fields.*";
    public readonly label = "Two wildcards";
    public readonly group = "Test";
    public readonly schema = z.string();
}

export const TestTwoWildcardSettingsField = NavigationSettingsField.createImplementation({
    implementation: TestTwoWildcardSettingsFieldImpl,
    dependencies: []
});

class TestEntryTemplateSettingsFieldImpl implements NavigationSettingsField.Interface {
    public readonly key = "cms.entryUrlTemplate";
    public readonly label = "Entry URL";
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

/** `validate` rejects when any input is "/throw" and returns an error for "/error". */
class TestCheckedSettingsFieldImpl implements NavigationSettingsField.Interface {
    public readonly key = "test.checked";
    public readonly label = "Test checked";
    public readonly group = "Test";
    public readonly schema = z.string().startsWith("/");

    public async validate(
        inputs: NavigationSettingsField.ValidateInput[]
    ): Promise<NavigationSettingsField.Issue[]> {
        if (inputs.some(input => input.value === "/throw")) {
            throw new Error("Validation backend is down.");
        }
        return inputs.flatMap((input, index) =>
            input.value === "/error"
                ? [
                      {
                          index,
                          severity: "error" as const,
                          code: "checkedError",
                          message: "Checked value is not allowed."
                      }
                  ]
                : []
        );
    }
}

export const TestCheckedSettingsField = NavigationSettingsField.createImplementation({
    implementation: TestCheckedSettingsFieldImpl,
    dependencies: []
});

export const previewCalls: NavigationSettingsField.PreviewInput[] = [];

/** `placeholders` and `preview` echo their input; "/throw" throws a BaseError. */
class TestPreviewSettingsFieldImpl implements NavigationSettingsField.Interface {
    public readonly key = "test.preview";
    public readonly label = "Test preview";
    public readonly group = "Test";
    public readonly schema = z
        .string()
        .trim()
        .startsWith("/", "Must start with a slash.")
        .refine(value => !value.startsWith("//"), "Must not start with two slashes.");

    public async placeholders(
        input: NavigationSettingsField.PlaceholdersInput
    ): Promise<NavigationSettingsField.Placeholder[]> {
        if (input.context.fail) {
            throw new PreviewTestError();
        }
        return [
            {
                name: input.key,
                label: JSON.stringify(input.context),
                kind: "text",
                uniquePerEntry: true,
                warning: { code: "titleField", message: "Changes on rename." }
            },
            { name: "language", label: "Language", kind: "date" }
        ];
    }

    public async preview(
        input: NavigationSettingsField.PreviewInput
    ): Promise<NavigationSettingsField.Preview> {
        previewCalls.push(input);
        if (input.value === "/throw") {
            throw new PreviewTestError();
        }
        return {
            url: `https://example.com${input.value}`,
            placeholder: JSON.stringify(input.context),
            errors: [],
            warnings: [{ code: "lastPublishedOn", message: "Changes on republish." }]
        };
    }
}

class PreviewTestError extends BaseError {
    override readonly code = "PREVIEW_TEST_ERROR" as const;
    constructor() {
        super({ message: "Preview backend is down." });
    }
}

export const TestPreviewSettingsField = NavigationSettingsField.createImplementation({
    implementation: TestPreviewSettingsFieldImpl,
    dependencies: []
});
