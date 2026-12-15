import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { SettingsLevelChain } from "~/admin/domain/settings/SettingsLevelChain.js";
import type { SettingsLevelValues } from "~/admin/domain/settings/SettingsLevelValues.js";
import { SettingRow } from "./SettingRow.js";
import type { SettingRowInput } from "./SettingRowInput.js";
import type { SettingsScope } from "./SettingsScope.js";

const KEY = "cms.models.a.entryUrlTemplate";
const DEFAULT_KEY = "cms.entryUrlTemplate";

const levels = {
    node: (values: Record<string, unknown>): SettingsLevelValues => ({
        level: "node",
        language: "de",
        values
    }),
    menu: (values: Record<string, unknown>): SettingsLevelValues => ({
        level: "menu",
        language: "de",
        values
    }),
    language: (values: Record<string, unknown>): SettingsLevelValues => ({
        level: "language",
        language: "de",
        values
    }),
    global: (values: Record<string, unknown>): SettingsLevelValues => ({
        level: "global",
        language: null,
        values
    })
};

const labels = (level: SettingsLevelValues): string => {
    if (level.level === "node") {
        return "this node";
    }
    if (level.level === "menu") {
        return "this menu";
    }
    return level.level === "language" ? "German" : "site-wide";
};

const menuScope: SettingsScope = { level: "menu", language: "de", label: "this menu" };
const germanScope: SettingsScope = { level: "language", language: "de", label: "German" };
const globalScope: SettingsScope = { level: "global", language: null, label: "site-wide" };

const input = (
    scope: SettingsScope,
    chainLevels: SettingsLevelValues[],
    overrides: Partial<SettingRowInput> = {}
): SettingRowInput => {
    const own = chainLevels[0].values;
    return {
        key: KEY,
        field: { key: KEY, label: "Entry URL", group: "CMS", description: "Hint" },
        scope,
        ownValue: own[KEY],
        owned: Object.hasOwn(own, KEY),
        chain: SettingsLevelChain.from(chainLevels).entries([KEY, DEFAULT_KEY]),
        levelLabel: labels,
        valueLabels: null,
        baseUrl: null,
        trailingSlash: null,
        error: null,
        warnings: [],
        readOnly: false,
        ...overrides
    };
};

describe("SettingRow", () => {
    it("describes an inherited value by its level and value", () => {
        const vm = SettingRow.from(
            input(menuScope, [levels.menu({}), levels.global({ [KEY]: "leave" })], {
                valueLabels: { leave: "Keep as built" }
            })
        ).toVm();
        expect(vm.inheritedDescription).toBe("From site-wide: Keep as built");
    });

    it("names the winning level in the inherited description", () => {
        const vm = SettingRow.from(
            input(menuScope, [
                levels.menu({}),
                levels.language({ [KEY]: "/de" }),
                levels.global({ [KEY]: "/g" })
            ])
        ).toVm();
        expect(vm.inheritedDescription).toBe("From German: /de");
    });

    it("describes an inherited empty value as not set", () => {
        const vm = SettingRow.from(input(menuScope, [levels.menu({}), levels.global({})])).toVm();
        expect(vm.inheritedDescription).toBe("From site-wide: not set");
    });

    it("has no inherited description on an owned row", () => {
        const vm = SettingRow.from(
            input(menuScope, [levels.menu({ [KEY]: "/a" }), levels.global({ [KEY]: "/g" })])
        ).toVm();
        expect(vm.inheritedDescription).toBeNull();
    });

    it("is set when the scope owns the key", () => {
        const vm = SettingRow.from(
            input(menuScope, [levels.menu({ [KEY]: "/a" }), levels.global({ [KEY]: "/g" })])
        ).toVm();
        expect(vm.set).toBe(true);
        expect(vm.value).toBe("/a");
        expect(vm.source).toEqual({ text: "Set for this menu", variant: "accent-light" });
        expect(vm.actionText).toBe("Reset");
        expect(vm.fallbackText).toBe("Site-wide: /g");
        expect(vm.label).toBe("Entry URL");
        expect(vm.fieldLabel).toBe("Entry URL");
        expect(vm.description).toBe("Hint");
    });

    it("is inherited from the winning level", () => {
        const vm = SettingRow.from(
            input(menuScope, [levels.menu({}), levels.global({ [KEY]: "/g" })])
        ).toVm();
        expect(vm.set).toBe(false);
        expect(vm.inheritedValue).toBe("/g");
        expect(vm.source).toEqual({ text: "From site-wide", variant: "neutral-light" });
        expect(vm.actionText).toBe("Override for this menu");
        expect(vm.fallbackText).toBeNull();
    });

    it("reads From German when a German default beats a global per-model value", () => {
        const vm = SettingRow.from(
            input(germanScope, [
                levels.language({ [DEFAULT_KEY]: "/de/{slug}" }),
                levels.global({ [KEY]: "/g" })
            ])
        ).toVm();
        expect(vm.set).toBe(false);
        expect(vm.inheritedValue).toBe("/de/{slug}");
        expect(vm.source?.text).toBe("From German");
        expect(vm.actionText).toBe("Set for German");
    });

    it("is not set when nothing resolves", () => {
        const vm = SettingRow.from(input(menuScope, [levels.menu({}), levels.global({})])).toVm();
        expect(vm.set).toBe(false);
        expect(vm.inheritedValue).toBeUndefined();
        expect(vm.source).toEqual({ text: "Not set", variant: "neutral-light" });
        expect(vm.actionText).toBe("Override for this menu");
    });

    it("keeps a non-string inherited value as it is", () => {
        const vm = SettingRow.from(
            input(menuScope, [levels.menu({}), levels.global({ [KEY]: { a: 1 } })])
        ).toVm();
        expect(vm.inheritedValue).toEqual({ a: 1 });
    });

    it("has no source or action site-wide", () => {
        const vm = SettingRow.from(input(globalScope, [levels.global({})])).toVm();
        expect(vm.source).toBeNull();
        expect(vm.actionText).toBeNull();
        expect(vm.set).toBe(true);
    });

    it("holds a node entry keyed by the override key", () => {
        const overrideKey = "entryUrlTemplate";
        const chain = [
            {
                level: levels.node({ [overrideKey]: "/n" }),
                key: overrideKey,
                value: "/n",
                used: true
            },
            ...SettingsLevelChain.from([levels.menu({ [KEY]: "/m" })])
                .entries([KEY])
                .map(entry => ({
                    ...entry,
                    used: false
                }))
        ];
        const nodeScope: SettingsScope = { level: "node", language: "de", label: "this node" };
        const vm = SettingRow.from({
            ...input(nodeScope, [levels.node({})]),
            key: overrideKey,
            ownValue: "/n",
            owned: true,
            chain
        }).toVm();
        expect(vm.key).toBe(overrideKey);
        expect(vm.settingKey).toBe(KEY);
        expect(vm.source?.text).toBe("Overridden on this node");
        expect(vm.chain).toBe(chain);
    });

    it("inherits on a node when the node entry does not own the override", () => {
        const overrideKey = "entryUrlTemplate";
        const menuChain = SettingsLevelChain.from([levels.menu({ [KEY]: "/m" })]).entries([KEY]);
        const chain = [
            { level: levels.node({}), key: null, value: undefined, used: false },
            ...menuChain
        ];
        const nodeScope: SettingsScope = { level: "node", language: "de", label: "this node" };
        const vm = SettingRow.from({
            ...input(nodeScope, [levels.node({})]),
            key: overrideKey,
            ownValue: undefined,
            owned: false,
            chain
        }).toVm();
        expect(vm.set).toBe(false);
        expect(vm.source?.text).toBe("From this menu");
        expect(vm.inheritedValue).toBe("/m");
        expect(vm.actionText).toBe("Override on this node");
    });

    it("carries error, warnings and read-only", () => {
        const vm = SettingRow.from(
            input(menuScope, [levels.menu({})], { error: "Bad", warnings: ["W"], readOnly: true })
        ).toVm();
        expect(vm.error).toBe("Bad");
        expect(vm.warnings).toEqual(["W"]);
        expect(vm.readOnly).toBe(true);
    });

    it("passes the scope's base URL on", () => {
        const rowInput = input(menuScope, [levels.menu({})], { baseUrl: "https://a.b" });
        const vm = SettingRow.from(rowInput).toVm();
        expect(vm.baseUrl).toBe("https://a.b");
    });

    it("carries the trailing-slash mode into the row", () => {
        const rowInput = input(menuScope, [levels.menu({})], { trailingSlash: "add" });
        const vm = SettingRow.from(rowInput).toVm();
        expect(vm.trailingSlash).toBe("add");
    });

    it("carries the value labels and prints the fallback value as its label", () => {
        const valueLabels: Record<string, string> = { add: "Always add" };
        const vm = SettingRow.from(
            input(
                germanScope,
                [levels.language({ [KEY]: "remove" }), levels.global({ [KEY]: "add" })],
                {
                    valueLabels
                }
            )
        ).toVm();
        expect(vm.valueLabels).toBe(valueLabels);
        expect(vm.fallbackText).toBe("Site-wide: Always add");
    });

    it("shows the chain past two levels and has a note with the chain or an action", () => {
        const menu = levels.menu({});
        const german = levels.language({});
        const global = levels.global({ [KEY]: "x" });
        const twoLevels = [
            { level: menu, key: null, value: undefined, used: false },
            { level: global, key: KEY, value: "x", used: true }
        ];
        const threeLevels = [twoLevels[0], { ...twoLevels[0], level: german }, twoLevels[1]];

        const short = SettingRow.from(input(menuScope, [menu, global], { chain: twoLevels }));
        expect(short.toVm().showChain).toBe(false);
        expect(short.toVm().hasNote).toBe(true);
        const long = SettingRow.from(input(menuScope, [menu, global], { chain: threeLevels }));
        expect(long.toVm().showChain).toBe(true);
        expect(long.toVm().hasNote).toBe(true);
    });

    it("has no note site-wide without a chain to show", () => {
        const vm = SettingRow.from(input(globalScope, [levels.global({})])).toVm();
        expect(vm.showChain).toBe(false);
        expect(vm.hasNote).toBe(false);
    });
});
