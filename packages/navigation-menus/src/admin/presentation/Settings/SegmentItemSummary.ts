import { SettingValueText } from "~/admin/domain/settings/SettingValueText.js";
import type { SegmentItemSummaryInput } from "./SegmentItemSummaryInput.js";
import type { SegmentItemSummaryVm } from "./SegmentItemSummaryVm.js";
import type { SettingRowVm } from "./SettingRowVm.js";
import type { SettingSourceVm } from "./SettingSourceVm.js";
import { STATUS_LIGHT } from "../statusTag.js";
import { SettingScopeTexts } from "./SettingScopeTexts.js";

const SEPARATOR = " · ";
const UNSAVED_TEXT = "Unsaved changes";

/** The one-line summary of a segment item (plan 8 Decisions 3, 4, 9). */
export class SegmentItemSummary {
    private constructor(private readonly input: SegmentItemSummaryInput) {}

    static from(input: SegmentItemSummaryInput): SegmentItemSummary {
        return new SegmentItemSummary(input);
    }

    toVm(): SegmentItemSummaryVm {
        const { input } = this;
        const error = input.rows.find(row => row.error !== null)?.error ?? null;
        const inheritedFrom = this.inheritedFrom();
        const ownPattern = input.setCount > 0 || inheritedFrom !== null;
        return {
            title: input.title,
            description: this.description(error, ownPattern),
            ownPattern,
            hasError: error !== null,
            sourceTag: this.sourceTag(error !== null, inheritedFrom)
        };
    }

    private description(error: string | null, ownPattern: boolean): string {
        if (error !== null) {
            return error;
        }
        if (this.input.changed) {
            return UNSAVED_TEXT;
        }
        const parts = this.input.rows.map(row => this.part(row)).filter(part => part !== null);
        if (!ownPattern || parts.length === 0) {
            return this.input.emptyText;
        }
        return parts.join(SEPARATOR);
    }

    private part(row: SettingRowVm): string | null {
        const value = row.set ? row.value : row.inheritedValue;
        const text = SettingValueText.from(value, row.valueLabels).toString();
        return text === "" ? null : `${row.fieldLabel} ${text}`;
    }

    /** The level label of the first row whose winning entry is its own key, else null. */
    private inheritedFrom(): string | null {
        for (const row of this.input.rows) {
            const winner = row.chain.find(entry => entry.used);
            if (winner && winner.key === row.key) {
                return this.input.levelLabel(winner.level);
            }
        }
        return null;
    }

    private sourceTag(hasError: boolean, inheritedFrom: string | null): SettingSourceVm {
        const { input } = this;
        const texts = SettingScopeTexts.from(input.scope);
        if (hasError) {
            return { text: "Fix errors", variant: "destructive-light" };
        }
        if (input.setCount > 0) {
            let text = `Set for ${input.scope.label}`;
            if (input.scope.level === "global") {
                text = "Set site-wide";
            }
            return { text, variant: "accent-light" };
        }
        if (inheritedFrom !== null) {
            return texts.inheritedTag(inheritedFrom);
        }
        return { text: input.fallbackTagText, variant: STATUS_LIGHT };
    }
}
