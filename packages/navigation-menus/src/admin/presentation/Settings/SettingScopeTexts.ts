import { STATUS_LIGHT } from "../statusTag.js";
import type { SettingSourceVm } from "./SettingSourceVm.js";
import type { SettingsScope } from "./SettingsScope.js";

/** The row texts per scope (plan 7d Decision 7). */
export class SettingScopeTexts {
    private constructor(private readonly scope: SettingsScope) {}

    static from(scope: SettingsScope): SettingScopeTexts {
        return new SettingScopeTexts(scope);
    }

    get setTag(): SettingSourceVm | null {
        const text = this.setText();
        return text === null ? null : { text, variant: "accent-light" };
    }

    get setAction(): string | null {
        switch (this.scope.level) {
            case "language":
                return "Use site-wide";
            case "menu":
                return "Reset";
            case "node":
                return "Use inherited";
            default:
                return null;
        }
    }

    get inheritedAction(): string | null {
        switch (this.scope.level) {
            case "language":
                return `Set for ${this.scope.label}`;
            case "menu":
                return "Override for this menu";
            case "node":
                return "Override on this node";
            default:
                return null;
        }
    }

    get notSetTag(): SettingSourceVm {
        return { text: "Not set", variant: STATUS_LIGHT };
    }

    inheritedTag(levelLabel: string): SettingSourceVm {
        return { text: `From ${levelLabel}`, variant: STATUS_LIGHT };
    }

    private setText(): string | null {
        switch (this.scope.level) {
            case "language":
                return `Set for ${this.scope.label}`;
            case "menu":
                return "Set for this menu";
            case "node":
                return "Overridden on this node";
            default:
                return null;
        }
    }
}
