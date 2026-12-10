import type { FieldPath } from "~/shared/FieldPath.js";
import { FieldDescriptor } from "./FieldDescriptor.js";
import type { FieldDescriptorDto } from "./FieldDescriptor.js";

/** The top-level fields of a content model, as the differ walks them. */
export class ModelFields {
    private constructor(readonly fields: FieldDescriptor[]) {}

    static from(dtos: FieldDescriptorDto[]): ModelFields {
        const fields = dtos.map(dto => FieldDescriptor.from(dto));
        return new ModelFields(fields);
    }

    /**
     * The label of the deepest field in `path`.
     *
     * Item and index segments select an item of the field before them, so `sections#abc.title` is
     * labelled by `title` and `sections#abc` by `sections`. Without the block's value the template
     * of a dynamic zone is unknown, so a path into one stops at the zone's own label. Empty for the
     * root, and for the part of a path the model no longer has.
     */
    labelAt(path: FieldPath): string {
        let current: FieldDescriptor[] | undefined = this.fields;
        let label = "";

        for (const fieldId of path.fieldIds()) {
            const field: FieldDescriptor | undefined = current?.find(
                candidate => candidate.fieldId === fieldId
            );
            if (!field) {
                return label;
            }

            label = field.label;
            current = field.children;
        }

        return label;
    }
}
