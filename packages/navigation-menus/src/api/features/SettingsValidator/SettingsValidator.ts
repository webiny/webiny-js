import {
    isValidSettingsKey,
    type NavigationSettingsField
} from "@webiny/api-core/features/navigationMenus/index.js";
import {
    SettingsValidator as ValidatorAbstraction,
    type SettingsKeyIssue,
    type SettingsKeyWarning
} from "./abstractions.js";
import { SettingsFieldRegistry } from "~/api/features/SettingsFieldRegistry/abstractions.js";
import { deepEqual } from "~/api/domain/tree.js";

interface FieldGroup {
    field: NavigationSettingsField.Interface;
    inputs: NavigationSettingsField.ValidateInput[];
    refs: string[];
}

class SettingsValidatorImpl implements ValidatorAbstraction.Interface {
    public constructor(private readonly registry: SettingsFieldRegistry.Interface) {}

    public async execute(maps: ValidatorAbstraction.Map[]): Promise<ValidatorAbstraction.Output> {
        const issues: SettingsKeyIssue[] = [];
        const warnings: SettingsKeyWarning[] = [];
        const groups = new Map<NavigationSettingsField.Interface, FieldGroup>();

        for (const map of maps) {
            for (const key of Object.keys(map.values)) {
                const value = map.values[key];
                if (Object.hasOwn(map.previous, key) && deepEqual(value, map.previous[key])) {
                    continue;
                }
                if (!isValidSettingsKey(key)) {
                    issues.push({
                        ref: map.ref,
                        key,
                        code: "invalidSettingKey",
                        message: `Invalid setting key "${key}".`
                    });
                    continue;
                }
                const field = this.registry.find(key);
                if (!field) {
                    issues.push({
                        ref: map.ref,
                        key,
                        code: "unknownSetting",
                        message: `Unknown setting "${key}".`
                    });
                    continue;
                }
                const parsed = field.schema.safeParse(value);
                if (!parsed.success) {
                    issues.push({
                        ref: map.ref,
                        key,
                        code: "invalidSetting",
                        message: parsed.error.issues[0]?.message ?? "Invalid value."
                    });
                    continue;
                }
                if (!field.validate) {
                    continue;
                }
                let group = groups.get(field);
                if (!group) {
                    group = { field, inputs: [], refs: [] };
                    groups.set(field, group);
                }
                group.inputs.push({
                    key,
                    value: parsed.data,
                    level: map.level,
                    language: map.language,
                    node: map.node
                });
                group.refs.push(map.ref);
            }
        }

        const results = await Promise.all(
            Array.from(groups.values()).map(group => group.field.validate!(group.inputs))
        );

        Array.from(groups.values()).forEach((group, groupIndex) => {
            for (const result of results[groupIndex]) {
                const input = group.inputs[result.index];
                if (!input) {
                    continue;
                }
                const ref = group.refs[result.index];
                if (result.severity === "error") {
                    issues.push({
                        ref,
                        key: input.key,
                        code: "invalidSetting",
                        message: result.message
                    });
                } else {
                    warnings.push({
                        ref,
                        key: input.key,
                        code: result.code,
                        message: result.message
                    });
                }
            }
        });

        return { issues, warnings };
    }
}

export const SettingsValidator = ValidatorAbstraction.createImplementation({
    implementation: SettingsValidatorImpl,
    dependencies: [SettingsFieldRegistry]
});
