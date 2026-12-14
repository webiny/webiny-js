import type { NavigationMenuNode } from "~/api/contracts/index.js";
import type { NavigationResolvedSettings } from "~/api/contracts/index.js";
import type { NavigationSettingsLevel } from "~/api/contracts/index.js";
import type { NavigationSettingsLevelValues } from "~/api/contracts/index.js";
import { NodeTypeRegistry } from "~/api/features/NodeTypeRegistry/abstractions.js";
import { SettingsFieldRegistry } from "~/api/features/SettingsFieldRegistry/abstractions.js";
import type { NavigationSettingsValues } from "~/api/domain/settings.js";
import { SettingsCascade as CascadeAbstraction } from "./abstractions.js";

class ResolvedSettings implements NavigationResolvedSettings {
    public constructor(public readonly levels: NavigationSettingsLevelValues[]) {}

    public value(key: string): unknown {
        return this.levels.find(l => Object.hasOwn(l.values, key))?.values[key];
    }

    public source(key: string): NavigationSettingsLevel | undefined {
        return this.levels.find(l => Object.hasOwn(l.values, key))?.level;
    }
}

class SettingsCascadeImpl implements CascadeAbstraction.Interface {
    public constructor(
        private readonly fields: SettingsFieldRegistry.Interface,
        private readonly nodeTypes: NodeTypeRegistry.Interface
    ) {}

    public forMenu(input: CascadeAbstraction.Input): NavigationResolvedSettings {
        const levels: NavigationSettingsLevelValues[] = [this.parse("menu", input.menuSettings)];
        const { language, settings } = input;
        if (language !== undefined && Object.hasOwn(settings.languages, language)) {
            levels.push(this.parse("language", settings.languages[language]));
        }
        levels.push(this.parse("global", settings.global));
        return new ResolvedSettings(levels);
    }

    public forNode(
        menu: NavigationResolvedSettings,
        node: NavigationMenuNode
    ): NavigationResolvedSettings {
        const overridable = this.nodeTypes.get(node.type)?.overridableSettings;
        const overrides = node.overrides;
        if (!overridable || !overrides) {
            return menu;
        }
        const raw: NavigationSettingsValues = {};
        for (const { overrideKey, settingKey } of overridable) {
            if (Object.hasOwn(overrides, overrideKey)) {
                raw[settingKey] = overrides[overrideKey];
            }
        }
        if (Object.keys(raw).length === 0) {
            return menu;
        }
        return new ResolvedSettings([this.parse("node", raw), ...menu.levels]);
    }

    private parse(
        level: NavigationSettingsLevel,
        raw: NavigationSettingsValues
    ): NavigationSettingsLevelValues {
        const values: NavigationSettingsValues = {};
        for (const key of Object.keys(raw)) {
            const field = this.fields.find(key);
            if (!field) {
                continue;
            }
            const parsed = field.schema.safeParse(raw[key]);
            if (parsed.success) {
                values[key] = parsed.data;
            }
        }
        return { level, values };
    }
}

export const SettingsCascade = CascadeAbstraction.createImplementation({
    implementation: SettingsCascadeImpl,
    dependencies: [SettingsFieldRegistry, NodeTypeRegistry]
});
