/**
 * A value held by an entry field, or by one item of a list field, as the differ reads it.
 *
 * Values come straight from storage, so any of them can have the wrong shape. Every question here
 * answers safely for anything.
 */
export class FieldValue {
    private constructor(private readonly value: unknown) {}

    static from(value: unknown): FieldValue {
        return new FieldValue(value);
    }

    /** The value as a nested block (an object field's value, or a list item), when it is one. */
    asBlock(): Record<string, unknown> | undefined {
        if (this.value === null || typeof this.value !== "object") {
            return undefined;
        }
        if (Array.isArray(this.value) || this.value instanceof Date) {
            return undefined;
        }
        return this.value as Record<string, unknown>;
    }

    isBlock(): boolean {
        return this.asBlock() !== undefined;
    }

    /** The items of a list field; an empty list for anything that is not one. */
    asList(): unknown[] {
        return Array.isArray(this.value) ? this.value : [];
    }

    /** The block's stable `_id`, when it has a non-empty one. */
    itemId(): string | undefined {
        const id = this.asBlock()?._id;
        if (typeof id === "string" && id !== "") {
            return id;
        }
        return undefined;
    }

    /** The dynamic-zone template the block was written with. */
    templateId(): string | undefined {
        const templateId = this.asBlock()?._templateId;
        return typeof templateId === "string" ? templateId : undefined;
    }
}
