import type { FieldPath } from "~/shared/FieldPath.js";
import type { FieldValue } from "./FieldValue.js";
import type { ChangesetEntry } from "./types.js";
import type { ChangesetOperation } from "./types.js";

/**
 * The only three things diffing needs to know about a field: whether it holds a value, a nested
 * object, or a dynamic zone. Everything else about a field is presentation.
 */
export type FieldKind = "scalar" | "object" | "dynamicZone";

export interface TemplateDescriptorDto {
    /** Matched against a block's `_templateId`. */
    id: string;
    label: string;
    fields: FieldDescriptorDto[];
}

/**
 * A model field as the differ sees it. The differ reads this rather than a CMS model, so every
 * diff behaviour can be tested with hand-written fields and values.
 */
export interface FieldDescriptorDto {
    fieldId: string;
    /** Captured into the changeset, so the timeline stays legible after a rename. */
    label: string;
    kind: FieldKind;
    list: boolean;
    /** Children of an `object` field. */
    fields?: FieldDescriptorDto[];
    /** Templates of a `dynamicZone` field. */
    templates?: TemplateDescriptorDto[];
}

interface FieldTemplate {
    id: string;
    fields: FieldDescriptor[];
}

export class FieldDescriptor {
    private constructor(
        private readonly dto: FieldDescriptorDto,
        private readonly childFields: FieldDescriptor[] | undefined,
        private readonly templates: FieldTemplate[] | undefined
    ) {}

    static from(dto: FieldDescriptorDto): FieldDescriptor {
        let childFields: FieldDescriptor[] | undefined;
        if (dto.fields) {
            childFields = dto.fields.map(field => FieldDescriptor.from(field));
        }

        let templates: FieldTemplate[] | undefined;
        if (dto.templates) {
            templates = dto.templates.map(template => {
                const fields = template.fields.map(field => FieldDescriptor.from(field));
                return { id: template.id, fields };
            });
        }

        return new FieldDescriptor(dto, childFields, templates);
    }

    get fieldId(): string {
        return this.dto.fieldId;
    }

    get label(): string {
        return this.dto.label;
    }

    get list(): boolean {
        return this.dto.list;
    }

    isScalar(): boolean {
        return this.dto.kind === "scalar";
    }

    isObject(): boolean {
        return this.dto.kind === "object";
    }

    isDynamicZone(): boolean {
        return this.dto.kind === "dynamicZone";
    }

    /** An object field's children. Undefined for anything else. */
    get children(): FieldDescriptor[] | undefined {
        if (!this.isObject()) {
            return undefined;
        }
        return this.childFields;
    }

    /**
     * The changeset entry for a change to this field at `path`: where, and the label the field has
     * now. Never the value.
     */
    changeAt(path: FieldPath, operation?: ChangesetOperation): ChangesetEntry {
        const entry: ChangesetEntry = { path: path.toString(), label: this.label };
        if (operation) {
            entry.operation = operation;
        }
        return entry;
    }

    /**
     * The fields of one block of this field. For a dynamic zone that is the template named by the
     * block's `_templateId`, and undefined when the model no longer defines it.
     */
    childFieldsFor(block: FieldValue): FieldDescriptor[] | undefined {
        if (this.isObject()) {
            return this.children;
        }

        if (!this.isDynamicZone()) {
            return undefined;
        }

        const templateId = block.templateId();
        if (templateId === undefined) {
            return undefined;
        }

        return this.templates?.find(template => template.id === templateId)?.fields;
    }
}
