import type { SettingChainEntry } from "~/admin/domain/settings/SettingChainEntry.js";
import type { SettingRowInput } from "./SettingRowInput.js";
import type { SettingRowVm } from "./SettingRowVm.js";
import type { SettingSourceVm } from "./SettingSourceVm.js";
import { SettingValueText } from "~/admin/domain/settings/SettingValueText.js";
import { SettingScopeTexts } from "./SettingScopeTexts.js";

export class SettingRow {
    private constructor(private readonly input: SettingRowInput) {}

    static from(input: SettingRowInput): SettingRow {
        return new SettingRow(input);
    }

    toVm(): SettingRowVm {
        const { input } = this;
        const texts = SettingScopeTexts.from(input.scope);
        const siteWide = input.scope.level === "global";
        const set = siteWide || input.owned;
        const winner = input.chain.find(entry => entry.used);
        const inheritedValue = set ? undefined : winner?.value;
        const source = set ? texts.setTag : this.inheritedSource(texts, winner);
        const actionText = set ? texts.setAction : texts.inheritedAction;
        const fallbackText = set && !siteWide ? this.fallbackText() : null;
        const showChain = input.chain.length > 2;
        return {
            key: input.key,
            settingKey: input.field.key,
            label: input.field.label,
            fieldLabel: input.field.label,
            description: input.field.description,
            inheritedDescription: set ? null : this.inheritedDescription(winner),
            set,
            value: input.ownValue,
            inheritedValue,
            source,
            actionText,
            fallbackText,
            chain: input.chain,
            showChain,
            hasNote: fallbackText !== null || actionText !== null || showChain,
            valueLabels: input.valueLabels,
            baseUrl: input.baseUrl,
            trailingSlash: input.trailingSlash,
            error: input.error,
            warnings: input.warnings,
            readOnly: input.readOnly
        };
    }

    private fallbackText(): string | null {
        const lower = this.input.chain.slice(1).find(entry => entry.key !== null);
        if (!lower) {
            return null;
        }
        const label = this.input.levelLabel(lower.level);
        const value = SettingValueText.from(lower.value, this.input.valueLabels);
        return `${label.charAt(0).toUpperCase()}${label.slice(1)}: ${value.toString()}`;
    }

    private inheritedDescription(winner: SettingChainEntry | undefined): string | null {
        const source = winner ?? this.input.chain[this.input.chain.length - 1];
        if (!source) {
            return null;
        }
        const label = this.input.levelLabel(source.level);
        const value = SettingValueText.from(winner?.value, this.input.valueLabels).toString();
        return `From ${label}: ${value === "" ? "not set" : value}`;
    }

    private inheritedSource(
        texts: SettingScopeTexts,
        winner: SettingChainEntry | undefined
    ): SettingSourceVm {
        if (!winner) {
            return texts.notSetTag;
        }
        return texts.inheritedTag(this.input.levelLabel(winner.level));
    }
}
