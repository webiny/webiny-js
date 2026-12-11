import { FieldPath } from "~/shared/FieldPath.js";

/** The rule shape the model editor writes, reduced to what this decision reads. */
export interface FieldAccessRule {
    type: string;
    action: string;
    [key: string]: unknown;
}

/** A model field, reduced the same way. Nested containers carry their own fields. */
export interface PermissionedField {
    fieldId: string;
    rules?: FieldAccessRule[] | null;
    fields?: PermissionedField[] | null;
    settings?: {
        fields?: PermissionedField[] | null;
        templates?: { fields?: PermissionedField[] | null }[] | null;
    } | null;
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
     * Every field of a model whose access rules hide it from this reader.
     *
     * `matches` decides whether a rule applies to the current identity. That is the CMS's
     * judgement, passed in so this package never owns a second implementation of field
     * permissions that could disagree with the form's.
     */
    static fromModelFields(
        fields: PermissionedField[],
        matches: (rule: FieldAccessRule) => boolean
    ): HiddenFields {
        const hidden = new Set<string>();
        HiddenFields.collect(fields, matches, hidden);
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

    private static collect(
        fields: PermissionedField[],
        matches: (rule: FieldAccessRule) => boolean,
        hidden: Set<string>
    ): void {
        for (const field of fields) {
            const rules = field.rules ?? [];
            const denies = rules.some(
                rule => rule.type === "accessControl" && rule.action === "hide" && matches(rule)
            );

            if (denies) {
                hidden.add(field.fieldId);
            }

            // A container's children carry their own rules, and a hidden container says nothing
            // about them, so the walk continues either way.
            HiddenFields.collect(field.fields ?? [], matches, hidden);
            HiddenFields.collect(field.settings?.fields ?? [], matches, hidden);

            for (const template of field.settings?.templates ?? []) {
                HiddenFields.collect(template.fields ?? [], matches, hidden);
            }
        }
    }
}
