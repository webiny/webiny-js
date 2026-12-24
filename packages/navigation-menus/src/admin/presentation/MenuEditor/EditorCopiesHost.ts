import type { MenuCopiesData } from "~/admin/domain/MenuCopyItem.js";
import type { MenuRecordData } from "~/admin/domain/MenuDetails.js";
import type { LanguageCopiesPresenter } from "~/admin/presentation/LanguageCopies/abstractions.js";
import type { MenuEditorVm } from "./abstractions.js";

export interface EditorCopiesHost {
    readonly vm: MenuEditorVm;
    readonly record: MenuRecordData | null;
    readonly disposed: boolean;
    readonly languageCopies: LanguageCopiesPresenter.Interface;
    adoptCopies(data: MenuCopiesData): void;
    setRecord(record: MenuRecordData): void;
    reload(): Promise<void>;
}
