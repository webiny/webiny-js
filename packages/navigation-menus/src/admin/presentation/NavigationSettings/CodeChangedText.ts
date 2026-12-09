import type { CodeChanges } from "~/admin/domain/settings/CodeChanges.js";
import type { CodeChangePart } from "~/admin/domain/settings/CodeChangePart.js";

// Placeholders (plan 7d Decision 11).
const TITLE = "Code changed since the last build";
const TRUNCATED_LINE = "Only the latest 500 builds were checked.";
const CONTRIBUTION_SEPARATOR = ":";

interface PartLabel {
    part: string;
    label: string;
    withNames: boolean;
}

const PART_LABELS: PartLabel[] = [
    { part: "nodeTypes", label: "Node types", withNames: true },
    { part: "nodeFields", label: "Node fields", withNames: false },
    { part: "settings", label: "Settings", withNames: false },
    { part: "contributions", label: "Content the menus use", withNames: true }
];

/** The words of the "Code changed" banner, derived from the API's code changes. */
export class CodeChangedText {
    private constructor(private readonly changes: CodeChanges) {}

    static from(changes: CodeChanges): CodeChangedText {
        return new CodeChangedText(changes);
    }

    title(): string {
        return TITLE;
    }

    lines(): string[] {
        const lines: string[] = [];
        for (const item of PART_LABELS) {
            const change = this.changes.changes.find(entry => entry.part === item.part);
            if (change) {
                lines.push(this.partLine(item, change));
            }
        }
        const { outdatedMenus, builtMenus } = this.changes;
        lines.push(`${outdatedMenus} of ${builtMenus} menus were built with older code.`);
        if (this.changes.truncated) {
            lines.push(TRUNCATED_LINE);
        }
        return lines;
    }

    action(): string {
        return `Rebuild all ${this.changes.outdatedMenus} menus`;
    }

    private partLine(item: PartLabel, change: CodeChangePart): string {
        if (!item.withNames) {
            return item.label;
        }
        const names = item.part === "contributions" ? this.contributionKeys(change) : change.names;
        return names.length > 0 ? `${item.label}: ${names.join(", ")}` : item.label;
    }

    /** Contribution names are `<type>:<key>`; the key is what the user knows. */
    private contributionKeys(change: CodeChangePart): string[] {
        const keys = change.names.map(name => name.slice(name.indexOf(CONTRIBUTION_SEPARATOR) + 1));
        return [...new Set(keys)];
    }
}
