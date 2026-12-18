import { createAbstraction } from "@webiny/feature/admin";
import { FormModel } from "@webiny/app-admin";
import type { IFormModel } from "@webiny/app-admin/features/formModel/abstractions.js";
import type { CmsContentEntry, CmsContentEntryStatusType } from "~/types.js";
import type { CmsModel } from "~/types.js";

export interface IContentEntryFormViewModel {
    loading: string | null;
    loadError: string | null;
    entry: CmsContentEntry | null;
    canCreateNewRevision: boolean;
    model: CmsModel;
    form: FormModel.FormVM | null;
    status: CmsContentEntryStatusType | undefined;
    canSave: boolean;
    canPublish: boolean;
    canUnpublish: boolean;
    canDelete: boolean;
    isNewEntry: boolean;
    isDirty: boolean;
}

export interface IContentEntryFormPresenter {
    vm: IContentEntryFormViewModel;
    loadRevision(id: string): Promise<void>;
    saveRevision(options?: { skipValidation?: boolean }): Promise<boolean>;
    publishRevision(): Promise<boolean>;
    unpublishRevision(): Promise<boolean>;
    deleteEntry(): Promise<boolean>;
    setFolderId(folderId: string | null): void;
    newEntry(initialValues?: Record<string, unknown>): void;
    patchEntryMeta(meta: Partial<CmsContentEntry["meta"]>): void;
    reset(): void;
}

export const ContentEntryFormPresenter = createAbstraction<IContentEntryFormPresenter>(
    "ContentEntryFormPresenter"
);

export namespace ContentEntryFormPresenter {
    export type Interface = IContentEntryFormPresenter;
    export type ViewModel = IContentEntryFormViewModel;
}

export interface IContentEntryFormModelModifier {
    modifyForm(form: IFormModel, model: CmsModel): void;
}

export const ContentEntryFormModelModifier = createAbstraction<IContentEntryFormModelModifier>(
    "ContentEntryFormModelModifier"
);

export namespace ContentEntryFormModelModifier {
    export type Interface = IContentEntryFormModelModifier;
}

/**
 * Builds the form of an entry of a model: the fields and layout of the model, changed by every
 * `ContentEntryFormModelModifier`. Every form that shows an entry is built here, so two forms of
 * the same model have the same fields and give their data in the same shape.
 */
export interface IContentEntryFormFactory {
    /** With `values`, the form holds them and is not dirty. */
    create(model: CmsModel, values?: Record<string, unknown>): FormModel.Interface;
}

export const ContentEntryFormFactory =
    createAbstraction<IContentEntryFormFactory>("ContentEntryFormFactory");

export namespace ContentEntryFormFactory {
    export type Interface = IContentEntryFormFactory;
}
