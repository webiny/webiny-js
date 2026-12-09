import { SettingValueText } from "~/admin/domain/settings/SettingValueText.js";
import type { SettingRowInput } from "./SettingRowInput.js";
import type { SettingRowVm } from "./SettingRowVm.js";
import type { SettingSourceVm } from "./SettingSourceVm.js";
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
        const inheritedText = set || !winner ? "" : SettingValueText.from(winner.value).toString();
        return {
            key: input.key,
            label: input.field.label,
            description: input.field.description,
            set,
            value: input.ownValue,
            inheritedText,
            source: this.source(texts, set),
            actionText: set ? texts.setAction : texts.inheritedAction,
            chain: input.chain,
            error: input.error,
            warnings: input.warnings,
            readOnly: input.readOnly
        };
    }

    private source(texts: SettingScopeTexts, set: boolean): SettingSourceVm | null {
        if (set) {
            return texts.setTag;
        }
        const winner = this.input.chain.find(entry => entry.used);
        if (!winner) {
            return texts.notSetTag;
        }
        return texts.inheritedTag(this.input.levelLabel(winner.level));
    }
}
