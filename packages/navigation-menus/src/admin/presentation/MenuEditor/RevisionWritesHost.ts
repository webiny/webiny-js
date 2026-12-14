import type { MenuCopyItem } from "~/admin/domain/MenuCopyItem.js";
import type { MenuEditToken } from "~/admin/domain/MenuDetails.js";
import type { MenuGroupData } from "~/admin/domain/MenuDetails.js";
import type { MenuRecordData } from "~/admin/domain/MenuDetails.js";
import type { MenuRevisionData } from "~/admin/domain/MenuDetails.js";
import type { MenuWriteResult } from "~/admin/domain/MenuDetails.js";
import type { NavigationMenuPermissions } from "~/admin/features/NavigationMenuPermissions/abstractions.js";
import type { BuildStatusPresenter } from "./BuildStatus/abstractions.js";
import type { RevisionsPresenter } from "./Revisions/abstractions.js";
import type { EditorDialog } from "./abstractions.js";
import type { MenuEditorLoadInput } from "./abstractions.js";
import type { ViewedRevision } from "./abstractions.js";
import type { EditorNotifier } from "./EditorNotifier.js";
import type { MenuWriteError } from "./MenuWriteError.js";
import type { RevisionOpener } from "./RevisionOpener.js";

/** What the revision writes read from and write to the editor presenter. */
export interface RevisionWritesHost {
    readonly token: MenuEditToken | null;
    readonly record: MenuRecordData | null;
    readonly menu: MenuRevisionData | null;
    readonly group: MenuGroupData | null;
    /** The language copies of the open menu's original; an open copy is among them. */
    readonly copies: MenuCopyItem[];
    readonly saving: boolean;
    readonly dialog: EditorDialog | null;
    readonly lastLoadInput: MenuEditorLoadInput | null;
    /** The view went away: a reload after a delete opens no drawer. */
    readonly disposed: boolean;
    readonly viewingRevision: ViewedRevision | null;
    readonly revisions: RevisionsPresenter.Interface;
    readonly build: BuildStatusPresenter.Interface;
    readonly notifier: EditorNotifier | null;
    /** Set by the view through `setRevisionOpener`; null before. */
    readonly revisionOpener: RevisionOpener | null;
    readonly permissions: NavigationMenuPermissions.Interface;
    publish(): Promise<void>;
    load(input: MenuEditorLoadInput): Promise<void>;
    adoptPublish(result: MenuWriteResult): void;
    showWriteError(error: MenuWriteError): void;
    languageLabel(language: string | null): string;
    /** Opens the language copies drawer for the open menu (the sync mode toast's action). */
    openLanguageCopies(): void;
    /** A MobX action. */
    setSaving(value: boolean, text?: string): void;
    /** A MobX action. */
    setDialog(dialog: EditorDialog | null): void;
    /** A MobX action. */
    setRecord(record: MenuRecordData): void;
}
