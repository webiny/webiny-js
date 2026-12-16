import type { MenuCopiesData } from "~/admin/domain/MenuCopyItem.js";
import type { MenuRecordData } from "~/admin/domain/MenuDetails.js";
import type { LanguageCopiesPresenter } from "~/admin/presentation/LanguageCopies/abstractions.js";
import type { MenuEditorVm } from "./abstractions.js";

/** What the editor's language copies wiring reads from and writes to the editor presenter. */
export interface EditorCopiesHost {
    readonly vm: MenuEditorVm;
    readonly record: MenuRecordData | null;
    /** The view went away: a late copies answer changes nothing. */
    readonly disposed: boolean;
    readonly languageCopies: LanguageCopiesPresenter.Interface;
    /** Takes the copies list and the original of the language switcher (a MobX action). */
    adoptCopies(data: MenuCopiesData): void;
    /** A MobX action. */
    setRecord(record: MenuRecordData): void;
    /** Loads the open menu again (a detached copy opens as an original). */
    reload(): Promise<void>;
}
