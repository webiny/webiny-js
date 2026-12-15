import type { MenuDeleteBlockedState } from "./abstractions.js";
import type { MenuDeleteConfirmState } from "./abstractions.js";
import type { MenuDeleteDialogState } from "./abstractions.js";
import type { MenuDeleteDialogTextsVm } from "./abstractions.js";

/** The title, text and footer hint of the open delete dialog. */
export class MenuDeleteDialogTexts {
    /** The blocked dialog's footer hint; also the disabled "Delete menu" reason. */
    private static readonly BLOCKED_HINT = "Delete stays off until no copies are left.";

    private constructor(
        private readonly title: string,
        private readonly text: string | null,
        private readonly hint: string | null
    ) {}

    public static from(dialog: MenuDeleteDialogState): MenuDeleteDialogTexts {
        if (dialog.kind === "blocked") {
            return MenuDeleteDialogTexts.blocked(dialog);
        }
        return MenuDeleteDialogTexts.confirm(dialog);
    }

    private static confirm(dialog: MenuDeleteConfirmState): MenuDeleteDialogTexts {
        let subject = dialog.title;
        if (dialog.languageLabel) {
            subject = `${dialog.title} (${dialog.languageLabel})`;
        }
        return new MenuDeleteDialogTexts(`Delete ${subject}?`, null, null);
    }

    private static blocked(dialog: MenuDeleteBlockedState): MenuDeleteDialogTexts {
        const title = dialog.title;
        if (dialog.canDeleteMenu) {
            return new MenuDeleteDialogTexts(
                `${title} has no copies left`,
                `Every language copy is deleted or detached. You can delete ${title} now.`,
                null
            );
        }
        let text = `${title} is the original of ${dialog.copies.length} language copies. Delete each copy, or detach it to keep it as its own menu. Then delete ${title}.`;
        if (dialog.copies.length === 1) {
            text = `${title} is the original of 1 language copy. Delete it, or detach it to keep it as its own menu. Then delete ${title}.`;
        }
        return new MenuDeleteDialogTexts(
            `${title} can't be deleted yet`,
            text,
            MenuDeleteDialogTexts.BLOCKED_HINT
        );
    }

    public toVm(): MenuDeleteDialogTextsVm {
        return { title: this.title, text: this.text, hint: this.hint };
    }
}
