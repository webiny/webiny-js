import { FieldName } from "./FieldName.js";

/**
 * One step of a path: a model field, an identified list item (`#<id>`), or a positional one
 * (`[<n>]`).
 */
export type PathSegment =
    | { kind: "field"; fieldId: string }
    | { kind: "item"; id: string }
    | { kind: "index"; index: number };

export interface DescribedPath {
    /**
     * Containing fields, outermost first, humanised from their ids.
     *
     * A record stores only the leaf's label, so an ancestor renamed since the change reads by its
     * old id here. Imperfect, and better than showing `sections#a1b2c3.blocks[2].title`.
     */
    ancestors: string[];
    /**
     * One-based position of the innermost positional list item, when there is one.
     *
     * Absent for identified items: an id says which block changed, not where it sits, and its
     * position may have moved since.
     */
    position?: number;
    /** True when the path ends at a list item rather than at a field inside one. */
    endsAtListItem: boolean;
}

/**
 * Where in an entry a change happened, fully qualified from the entry's root.
 *
 * Fully qualified because item ids are unique only within one list, not within an entry: two
 * sibling blocks can hold nested items with the same `_id`, so a path starting mid-tree is
 * ambiguous.
 *
 * Encoded as field ids joined with `.`, `#<id>` for an identified item and `[<n>]` for a
 * positional one. A positional segment covers two cases: a list of scalars, which has no identity,
 * and a list of objects whose items have no `_id` yet. Every entry written before stable ids holds
 * those until its next save, so positional segments are a permanent part of the encoding.
 *
 * Shared because the API (summaries) and the admin (the timeline) must name a field the same way.
 */
export class FieldPath {
    private static readonly SEPARATOR = /[.#[\]]/;
    private static readonly SEGMENTS = /(#?)([^.#[\]]+)|\[(\d+)\]/g;

    private constructor(readonly segments: readonly PathSegment[]) {}

    /** The entry as a whole. Encodes as an empty string. */
    static root(): FieldPath {
        return new FieldPath([]);
    }

    /** The inverse of `toString()`. */
    static parse(encoded: string): FieldPath {
        const segments: PathSegment[] = [];

        for (const match of encoded.matchAll(FieldPath.SEGMENTS)) {
            const [, hash, name, index] = match;

            if (index !== undefined) {
                const position = Number.parseInt(index, 10);
                segments.push({ kind: "index", index: position });
                continue;
            }

            if (hash === "#") {
                segments.push({ kind: "item", id: name! });
                continue;
            }

            segments.push({ kind: "field", fieldId: name! });
        }

        return new FieldPath(segments);
    }

    /**
     * The nearest path that contains all of `paths`, or the root when they share no segment.
     *
     * Segments are compared whole, so `authorName.x` and `author.x` share nothing.
     */
    static commonParent(paths: FieldPath[]): FieldPath {
        const [first, ...rest] = paths;

        if (!first) {
            return FieldPath.root();
        }

        let shared = first.segments.length;

        for (const path of rest) {
            let length = 0;

            while (
                length < shared &&
                length < path.segments.length &&
                FieldPath.sameSegment(first.segments[length]!, path.segments[length]!)
            ) {
                length++;
            }

            shared = length;
        }

        const segments = first.segments.slice(0, shared);
        return new FieldPath(segments);
    }

    /** Field ids are `a-zA-Z0-9`, so a separator in one is a bug, not data to escape. */
    withField(fieldId: string): FieldPath {
        FieldPath.assertEncodable(fieldId);
        return new FieldPath([...this.segments, { kind: "field", fieldId }]);
    }

    withItem(id: string): FieldPath {
        FieldPath.assertEncodable(id);
        return new FieldPath([...this.segments, { kind: "item", id }]);
    }

    withIndex(index: number): FieldPath {
        return new FieldPath([...this.segments, { kind: "index", index }]);
    }

    /**
     * One item of a list: by its stable id when it has one, by its position otherwise.
     *
     * The fallback is permanent, not a workaround: an entry gains ids only on its next write, so an
     * installation holds a mixture of both indefinitely.
     *
     * Item ids are data, not model: an import or API write can set any string. An id holding a
     * separator cannot be encoded, so that item is named by its position too.
     */
    withListItem(id: string | undefined, index: number): FieldPath {
        if (id && FieldPath.canEncode(id)) {
            return this.withItem(id);
        }
        return this.withIndex(index);
    }

    isRoot(): boolean {
        return this.segments.length === 0;
    }

    /** The field ids along the path, outermost first, without item or index segments. */
    fieldIds(): string[] {
        const fieldIds: string[] = [];

        for (const segment of this.segments) {
            if (segment.kind === "field") {
                fieldIds.push(segment.fieldId);
            }
        }

        return fieldIds;
    }

    /**
     * The structure the path names, without the leaf.
     *
     * The leaf is described by the label the record captured, so it is dropped here. When the path
     * ends at a list item, the last field is the list the item belongs to, and it stays.
     */
    describe(): DescribedPath {
        const fields: string[] = [];
        let position: number | undefined;
        let endsAtListItem = false;

        for (const segment of this.segments) {
            if (segment.kind === "field") {
                fields.push(segment.fieldId);
                endsAtListItem = false;
                continue;
            }

            if (segment.kind === "index") {
                position = segment.index + 1;
            }
            endsAtListItem = true;
        }

        const containers = endsAtListItem ? fields : fields.slice(0, -1);
        const described: DescribedPath = {
            ancestors: containers.map(fieldId => FieldName.fromFieldId(fieldId).toString()),
            endsAtListItem
        };

        if (position !== undefined) {
            described.position = position;
        }

        return described;
    }

    /**
     * The path and its leaf label as one phrase, `Page body › Testimonials › Heading`, for running
     * text such as a prompt or a log line.
     */
    toReadable(label: string): string {
        const { ancestors } = this.describe();

        if (label.trim() !== "") {
            return [...ancestors, label].join(" › ");
        }

        const leaf = this.leafName();
        return [...ancestors, leaf].join(" › ");
    }

    /**
     * The last segment written for a reader, for a change recorded without a label: a field id
     * humanised, an item segment as it is encoded.
     */
    leafName(): string {
        const last = this.segments.at(-1);

        if (!last) {
            return this.toString();
        }

        const lastSegment = FieldPath.encodeSegment(last);
        return FieldName.fromFieldId(lastSegment).toString();
    }

    equals(other: FieldPath): boolean {
        return this.toString() === other.toString();
    }

    toString(): string {
        let path = "";

        for (const segment of this.segments) {
            const encoded = FieldPath.encodeSegment(segment);

            if (segment.kind === "field" && path !== "") {
                path += ".";
            }
            path += encoded;
        }

        return path;
    }

    private static encodeSegment(segment: PathSegment): string {
        if (segment.kind === "field") {
            return segment.fieldId;
        }
        if (segment.kind === "item") {
            return `#${segment.id}`;
        }
        return `[${segment.index}]`;
    }

    private static sameSegment(one: PathSegment, other: PathSegment): boolean {
        return FieldPath.encodeSegment(one) === FieldPath.encodeSegment(other);
    }

    private static canEncode(value: string): boolean {
        return !FieldPath.SEPARATOR.test(value);
    }

    private static assertEncodable(value: string): void {
        if (!FieldPath.canEncode(value)) {
            throw new Error(
                `Cannot encode activity log path segment "${value}": it contains a separator character.`
            );
        }
    }
}
