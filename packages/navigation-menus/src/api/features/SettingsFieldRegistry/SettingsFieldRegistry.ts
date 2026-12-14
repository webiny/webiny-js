import { NavigationSettingsField } from "~/api/contracts/index.js";
import { isValidSettingsFieldKey } from "~/api/contracts/index.js";
import { matchesSettingsFieldKey } from "~/api/contracts/index.js";
import { SettingsFieldRegistry as RegistryAbstraction } from "./abstractions.js";

class SettingsFieldRegistryImpl implements RegistryAbstraction.Interface {
    private readonly exact = new Map<string, NavigationSettingsField.Interface>();
    private readonly patterns: NavigationSettingsField.Interface[] = [];
    private readonly fields: NavigationSettingsField.Interface[] = [];

    public constructor(fields: NavigationSettingsField.Interface[]) {
        const seen = new Set<string>();
        for (const field of fields) {
            if (!isValidSettingsFieldKey(field.key)) {
                throw new Error(`Invalid navigation settings field key "${field.key}".`);
            }
            if (seen.has(field.key)) {
                throw new Error(`Duplicate navigation settings field "${field.key}".`);
            }
            seen.add(field.key);
            this.fields.push(field);
            if (field.key.split(".").includes("*")) {
                this.patterns.push(field);
            } else {
                this.exact.set(field.key, field);
            }
        }
    }

    public find(key: string): NavigationSettingsField.Interface | undefined {
        const exact = this.exact.get(key);
        if (exact) {
            return exact;
        }
        return this.patterns.find(field => matchesSettingsFieldKey(field.key, key));
    }

    public list(): NavigationSettingsField.Interface[] {
        return [...this.fields];
    }
}

export const SettingsFieldRegistry = RegistryAbstraction.createImplementation({
    implementation: SettingsFieldRegistryImpl,
    dependencies: [[NavigationSettingsField, { multiple: true }]]
});
