import type { FormModel } from "@webiny/app-admin/features/formModel/abstractions.js";
import type { CmsDynamicZoneTemplate } from "~/types.js";
import type { CmsModel } from "~/types.js";
import type { CmsModelField } from "~/types.js";
import type { EntryInvalidField } from "~/domain/contentEntry/errors.js";
import type { CreateEntryUseCase } from "~/features/contentEntry/createEntry/abstractions.js";
import type { UpdateEntryUseCase } from "~/features/contentEntry/updateEntry/abstractions.js";
import type { CreateRevisionFromUseCase } from "~/features/contentEntry/createRevisionFrom/abstractions.js";

type ApiFieldError = Pick<EntryInvalidField, "fieldId" | "error" | "parents">;

/** What saving an entry can fail with: creating it, updating it, or creating a new revision. */
export type SaveEntryError =
    | CreateEntryUseCase.Error
    | UpdateEntryUseCase.Error
    | CreateRevisionFromUseCase.Error;

const isApiFieldError = (value: unknown): value is ApiFieldError => {
    const item = value as ApiFieldError;
    return typeof item?.fieldId === "string" && typeof item.error === "string";
};

const isIndex = (value: unknown): boolean => /^\d+$/.test(String(value));

/**
 * The API lists the parents of a nested field as `fieldId`, then the item index for list
 * fields, then the template's `gqlTypeName` for dynamic zones. Form paths have no template
 * segment, so walk the model to drop it: `blocks.0.PageHero.title` → `blocks.0.title`.
 */
const toFieldPath = (model: CmsModel, error: ApiFieldError): string => {
    const parents = error.parents ?? [];
    const path: string[] = [];
    let fields: CmsModelField[] = model.fields;

    for (let i = 0; i < parents.length; i++) {
        const field = fields.find(f => f.fieldId === String(parents[i]));
        if (!field) {
            return [...parents, error.fieldId].join(".");
        }
        path.push(field.fieldId);

        if (field.list && isIndex(parents[i + 1])) {
            path.push(String(parents[++i]));
        }

        if (field.type === "dynamicZone") {
            const templates = (field.settings?.templates ?? []) as CmsDynamicZoneTemplate[];
            const template = templates.find(t => t.gqlTypeName === String(parents[i + 1]));
            i++;
            fields = template?.fields ?? [];
        } else {
            fields = (field.settings?.fields ?? []) as CmsModelField[];
        }
    }

    return [...path, error.fieldId].join(".");
};

/**
 * Converts a failed save into form errors: per-field validation errors from the API are placed on
 * their fields, anything else is shown as a form-level error.
 */
export const toFormErrors = (error: SaveEntryError, model: CmsModel): FormModel.FormError[] => {
    if (error.is("Cms/Entry/ValidationError") && Array.isArray(error.data)) {
        const fieldErrors = (error.data as unknown[]).filter(isApiFieldError);
        if (fieldErrors.length > 0) {
            return fieldErrors.map(item => ({
                path: toFieldPath(model, item),
                message: item.error
            }));
        }
    }

    return [{ path: "", message: error.message || "Could not save the entry." }];
};
