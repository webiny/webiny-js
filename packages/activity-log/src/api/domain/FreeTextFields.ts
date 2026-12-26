import type { CmsModel } from "@webiny/api-headless-cms/types/index.js";
import type { CmsModelField } from "@webiny/api-headless-cms/types/index.js";
import { FieldPath } from "~/shared/FieldPath.js";
import { SummaryValue } from "./SummaryValue.js";
import type { SummaryValueEntry } from "./types.js";

/**
 * Which of a model's changed fields hold prose worth handing to a model.
 *
 * Type first, then length for the one type where length decides. Any type not named here,
 * including a project's own field type, is not prose: an unknown type can't make a job fire, only
 * fail to, which is the safe direction. `json` and `searchable-json` are arbitrary structure a
 * model has nothing to say about, and the values most likely to be enormous.
 */
export class FreeTextFields {
    /**
     * Prose by definition, whatever its length. Both are rare next to `text`, which is why type
     * alone can't decide.
     */
    private static readonly ALWAYS_FREE_TEXT = new Set(["long-text", "rich-text"]);

    /**
     * Covers a headline and a slug alike. Counted as prose, a job would fire on every title-and-slug
     * save; never counted, a save that rewrote three headings and a body would never fire. So
     * length decides.
     */
    private static readonly LENGTH_DEPENDENT = "text";

    private constructor(
        private readonly fields: CmsModelField[],
        private readonly minLength: number
    ) {}

    /**
     * @param minLength A `text` value at or above this length is prose. Measured on the longer of
     * the two sides, so deleting a paragraph counts as much as writing one.
     */
    static of(model: Pick<CmsModel, "fields">, minLength: number): FreeTextFields {
        return new FreeTextFields(model.fields ?? [], minLength);
    }

    isFreeText(entry: SummaryValueEntry): boolean {
        const path = FieldPath.parse(entry.path);
        const field = this.fieldAt(path);

        // The field is gone from the model, or the path doesn't resolve: nothing says it's prose.
        if (!field) {
            return false;
        }

        if (FreeTextFields.ALWAYS_FREE_TEXT.has(field.type)) {
            return true;
        }

        // A text field with predefined values is an enum wearing a text type, never prose.
        if (field.type !== FreeTextFields.LENGTH_DEPENDENT || field.predefinedValues?.enabled) {
            return false;
        }

        const before = SummaryValue.from(entry.before).length();
        const after = SummaryValue.from(entry.after).length();

        return Math.max(before, after) >= this.minLength;
    }

    /**
     * The field a path names, following only its field segments. A path into a dynamic zone
     * resolves through the templates, since a template's fields are not on the parent.
     */
    private fieldAt(path: FieldPath): CmsModelField | null {
        let candidates = this.fields;
        let found: CmsModelField | null = null;

        for (const fieldId of path.fieldIds()) {
            const match = candidates.find(field => field.fieldId === fieldId);

            if (!match) {
                return null;
            }

            found = match;
            candidates = FreeTextFields.childrenOf(match);
        }

        return found;
    }

    private static childrenOf(field: CmsModelField): CmsModelField[] {
        const objectFields: CmsModelField[] = field.settings?.fields ?? [];
        const templates: { fields?: CmsModelField[] }[] = field.settings?.templates ?? [];
        const templateFields = templates.flatMap(template => template.fields ?? []);

        return [...objectFields, ...templateFields];
    }
}
