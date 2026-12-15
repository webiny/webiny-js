import { Container } from "@webiny/di";
import { DiffEntryFeature } from "~/api/features/diffEntry/feature.js";
import { EntryDiffer } from "~/api/features/diffEntry/index.js";
import { ModelFields } from "~/api/domain/ModelFields.js";
import type { Changeset } from "~/api/domain/Changeset.js";
import type { FieldDescriptorDto } from "~/api/domain/FieldDescriptor.js";
import type { TemplateDescriptorDto } from "~/api/domain/FieldDescriptor.js";

export const scalar = (fieldId: string, list = false): FieldDescriptorDto => ({
    fieldId,
    label: fieldId,
    kind: "scalar",
    list
});

export const object = (
    fieldId: string,
    fields: FieldDescriptorDto[],
    list = false
): FieldDescriptorDto => ({
    fieldId,
    label: fieldId,
    kind: "object",
    list,
    fields
});

export const template = (id: string, fields: FieldDescriptorDto[]): TemplateDescriptorDto => ({
    id,
    label: id,
    fields
});

export const zone = (
    fieldId: string,
    templates: TemplateDescriptorDto[],
    list = true
): FieldDescriptorDto => ({
    fieldId,
    label: fieldId,
    kind: "dynamicZone",
    list,
    templates
});

/** The differ as the activity log registers it. */
export const createDiffer = (): EntryDiffer.Interface => {
    const container = new Container();
    DiffEntryFeature.register(container);
    return container.resolve(EntryDiffer);
};

const differ = createDiffer();

export const diff = (
    fields: FieldDescriptorDto[],
    before: EntryDiffer.Values,
    after: EntryDiffer.Values,
    maxEntries?: number
): Changeset => {
    const modelFields = ModelFields.from(fields);
    return differ.diff({ fields: modelFields, before, after, maxEntries });
};

/** A changeset as short lines, so expectations read the way the timeline would. */
export const summarise = (changeset: Changeset): string[] => {
    return changeset.entries.map(entry => {
        if (entry.operation) {
            return `${entry.operation} ${entry.path}`;
        }
        return entry.path;
    });
};
