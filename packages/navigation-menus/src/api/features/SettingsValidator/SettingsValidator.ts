import { isValidSettingsKey } from "~/api/contracts/index.js";
import type { NavigationSettingsField } from "~/api/contracts/index.js";
import { SettingsValidator as ValidatorAbstraction } from "./abstractions.js";
import type { SettingsKeyIssue } from "./abstractions.js";
import type { SettingsKeyWarning } from "./abstractions.js";
import { SettingsFieldRegistry } from "~/api/features/SettingsFieldRegistry/abstractions.js";
import { MenuValue } from "~/api/domain/MenuValue.js";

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
                if (
                    Object.hasOwn(map.previous, key) &&
                    MenuValue.equals(value, map.previous[key])
                ) {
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

        // `async` turns a synchronous throw from `validate` into a rejection too.
        const groupList = Array.from(groups.values());
        const validations = groupList.map(async group => group.field.validate!(group.inputs));
        const results = await Promise.allSettled(validations);

        groupList.forEach((group, groupIndex) => {
            const settled = results[groupIndex];
            if (settled.status === "rejected") {
                group.inputs.forEach((input, index) => {
                    issues.push({
                        ref: group.refs[index],
                        key: input.key,
                        code: "invalidSetting",
                        message: "This value could not be validated."
                    });
                });
                return;
            }
            for (const result of settled.value) {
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
