import { createAbstraction } from "@webiny/feature/admin";
import type { IFormModel } from "@webiny/app-admin/features/formModel/abstractions.js";
import type { CmsModel } from "@webiny/app-headless-cms-common/types/index.js";

export interface ICmsEntryFormFieldLock {
    readonly isLocked: boolean;
    track(form: IFormModel, model: Pick<CmsModel, "fields">): void;
    setLocked(isLocked: boolean): void;
}

export const CmsEntryFormFieldLock = createAbstraction<ICmsEntryFormFieldLock>(
    "Cms/Workflows/EntryFormFieldLock"
);

export namespace CmsEntryFormFieldLock {
    export type Interface = ICmsEntryFormFieldLock;
}
