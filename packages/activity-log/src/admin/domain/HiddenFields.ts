import { FieldPath } from "~/shared/FieldPath.js";

/** The rule shape the model editor writes, reduced to what this decision reads. */
export interface FieldAccessRule {
    type: string;
    target: string;
    operator: string;
    value: string | number | boolean | null;
    action: string;
}

/** The only rule the timeline applies: one that takes a field away from whoever it names. */
export interface HidingAccessRule extends FieldAccessRule {
    type: "accessControl";
    action: "hide";
}

/**
 * Decides whether a rule names the current reader. The CMS form's own matcher fits it, so the
 * timeline and the form beside it reach the same answer.
 */
export interface AccessRuleMatcher {
    matches(rule: HidingAccessRule): boolean;
}

/** One tab of a tabs block, with the rows placed in it. */
export interface PermissionedTab {
    rules?: FieldAccessRule[] | null;
    layout: PermissionedLayout;
}

/** A layout cell that isn't a field: a separator, an alert, or a block of tabs. */
export interface PermissionedLayoutBlock {
    type: string;
    rules?: FieldAccessRule[] | null;
    tabs?: PermissionedTab[] | null;
}

/** Rows of cells, each a field's `id` or a block, as the model editor stores a layout. */
export type PermissionedLayout = (string | PermissionedLayoutBlock)[][];

/** A model field, reduced the same way. Nested containers carry their own fields and layout. */
export interface PermissionedField {
    id: string;
    fieldId: string;
    rules?: FieldAccessRule[] | null;
    settings?: {
        fields?: PermissionedField[] | null;
        layout?: PermissionedLayout | null;
        templates?:
            | { fields?: PermissionedField[] | null; layout?: PermissionedLayout | null }[]
            | null;
    } | null;
}

/** A model's fields and where its layout places them. */
export interface PermissionedModel {
    fields: PermissionedField[];
    layout?: PermissionedLayout | null;
}

/**
 * The fields a reader has no access to, by field id.
 *
 * This is presentation, not access control: the CMS evaluates field permissions in the browser and
 * nowhere else, so the timeline does the same to stay consistent with the form beside it. The
 * values are already on the wire, so it protects nobody who opens the network tab.
 *
 * Only "No Access" (`hide`) counts. `disable` means the reader may read a field but not edit it,
 * and a timeline naming a read-only field discloses nothing the entry doesn't already show.
 */
export class HiddenFields {
    private constructor(private readonly fieldIds: ReadonlySet<string>) {}

    static none(): HiddenFields {
        return new HiddenFields(new Set());
    }

    static of(fieldIds: Iterable<string>): HiddenFields {
        return new HiddenFields(new Set(fieldIds));
    }

    /**
     * Every field of a model that the form hides from this reader: by a rule on the field itself,
     * or by a rule on a tab, or a whole tabs block, that the layout places it in.
     *
     * `matcher` decides whether a rule applies to the current identity. That is the CMS's
     * judgement, passed in so this package never owns a second implementation of field
     * permissions that could disagree with the form's.
     */
    static fromModel(model: PermissionedModel, matcher: AccessRuleMatcher): HiddenFields {
        const hidden = new Set<string>();
        HiddenFields.collect(model.fields, model.layout ?? [], matcher, hidden);
        return new HiddenFields(hidden);
    }

    isEmpty(): boolean {
        return this.fieldIds.size === 0;
    }

    has(fieldId: string): boolean {
        return this.fieldIds.has(fieldId);
    }

    /** Whether a changeset path runs through a hidden field. */
    touches(path: string): boolean {
        return FieldPath.parse(path)
            .fieldIds()
            .some(fieldId => this.fieldIds.has(fieldId));
    }

    /** A value that changes exactly when the set does, for telling one apart from the last. */
    identity(): string {
        return [...this.fieldIds].sort().join("|");
    }

    /** One level of fields: the model's own, an object's, or a dynamic zone template's. */
    private static collect(
        fields: PermissionedField[],
        layout: PermissionedLayout,
        matcher: AccessRuleMatcher,
        hidden: Set<string>
    ): void {
        const fieldIdsById = new Map<string, string>();

        for (const field of fields) {
            fieldIdsById.set(field.id, field.fieldId);

            if (HiddenFields.denies(field.rules, matcher)) {
                hidden.add(field.fieldId);
            }

            // A container's children carry their own rules, and a hidden container says nothing
            // about them, so the walk continues either way.
            const settings = field.settings;
            HiddenFields.collect(settings?.fields ?? [], settings?.layout ?? [], matcher, hidden);

            for (const template of settings?.templates ?? []) {
                HiddenFields.collect(template.fields ?? [], template.layout ?? [], matcher, hidden);
            }
        }

        HiddenFields.collectFromLayout(layout, fieldIdsById, false, matcher, hidden);
    }

    /**
     * The fields a layout places under a hidden tab. A rule on a tabs block applies to every tab
     * in it, and a tab's rules add to it, the same way the form passes them down to its rows.
     * Separators and alerts hide only themselves.
     */
    private static collectFromLayout(
        layout: PermissionedLayout,
        fieldIdsById: ReadonlyMap<string, string>,
        inHiddenTab: boolean,
        matcher: AccessRuleMatcher,
        hidden: Set<string>
    ): void {
        for (const row of layout) {
            for (const cell of row) {
                if (typeof cell === "string") {
                    const fieldId = fieldIdsById.get(cell);

                    if (inHiddenTab && fieldId) {
                        hidden.add(fieldId);
                    }
                    continue;
                }

                const blockDenies = inHiddenTab || HiddenFields.denies(cell.rules, matcher);

                for (const tab of cell.tabs ?? []) {
                    const tabDenies = blockDenies || HiddenFields.denies(tab.rules, matcher);
                    HiddenFields.collectFromLayout(
                        tab.layout,
                        fieldIdsById,
                        tabDenies,
                        matcher,
                        hidden
                    );
                }
            }
        }
    }

    private static denies(
        rules: FieldAccessRule[] | null | undefined,
        matcher: AccessRuleMatcher
    ): boolean {
        return (rules ?? []).some(rule => HiddenFields.isHidingRule(rule) && matcher.matches(rule));
    }

    private static isHidingRule(rule: FieldAccessRule): rule is HidingAccessRule {
        return rule.type === "accessControl" && rule.action === "hide";
    }
}
