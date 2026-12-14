import { ContentHash } from "./ContentHash.js";
import type { FieldDescriptor } from "./FieldDescriptor.js";
import { FieldValue } from "./FieldValue.js";

type Block = Record<string, unknown>;
type Memo<K extends object> = Map<K, WeakMap<object, ContentHash>>;

/**
 * Content hashes of one save's value trees, read through the model.
 *
 * - **Identity is not content, and only the model knows where identity is.** The `_id` of a block
 *   of an object or dynamic-zone field says which item it is, not what it holds, so it is left
 *   out. That lets the differ ask "same content?" apart from "same item?", which it needs when an
 *   import rewrote every id, and when an entry written before stable ids gets them on its next
 *   save. An `_id` inside a scalar value, such as a `json` field, is data and stays in. A
 *   dynamic-zone block's `_templateId` stays in, because swapping a template is a real change.
 * - **Each node is hashed once.** A block's hash is built from its fields' hashes and a list's from
 *   its items', and every hash is kept, keyed by the value object, for the rest of the diff. The
 *   differ descends and asks again for free, so content is serialised and digested once however
 *   deep it sits.
 *
 * One instance per diff.
 */
export class ContentHasher {
    private readonly scalars = new WeakMap<object, ContentHash>();
    private readonly lists: Memo<FieldDescriptor> = new Map();
    private readonly items: Memo<FieldDescriptor> = new Map();
    private readonly blocks = new Map<
        FieldDescriptor[],
        WeakMap<object, Map<string, ContentHash>>
    >();

    /** A field's value. */
    ofField(field: FieldDescriptor, value: unknown): ContentHash {
        if (field.isScalar()) {
            return this.ofScalar(value);
        }
        if (field.list) {
            return this.ofList(field, value);
        }
        return this.ofItem(field, value);
    }

    /** One block of an object or dynamic-zone field: a list item, or the field's single value. */
    ofItem(field: FieldDescriptor, value: unknown): ContentHash {
        const block = FieldValue.from(value).asBlock();
        if (!block) {
            // The wrong shape for the field: hashed as it is.
            return this.ofScalar(value);
        }
        return this.remember(this.items, field, block, () => this.hashBlock(field, block));
    }

    /** The hash of each of `fields` in `block`, by field id. */
    ofFields(fields: FieldDescriptor[], block: Block): Map<string, ContentHash> {
        let byBlock = this.blocks.get(fields);
        if (!byBlock) {
            byBlock = new WeakMap();
            this.blocks.set(fields, byBlock);
        }

        const known = byBlock.get(block);
        if (known) {
            return known;
        }

        const hashes = new Map<string, ContentHash>();
        for (const field of fields) {
            const hash = this.ofField(field, block[field.fieldId]);
            hashes.set(field.fieldId, hash);
        }

        byBlock.set(block, hashes);
        return hashes;
    }

    private ofScalar(value: unknown): ContentHash {
        // Primitives are small next to the subtrees above them; objects (json, rich text) are not.
        if (value === null || typeof value !== "object") {
            return ContentHash.of(value);
        }

        const known = this.scalars.get(value);
        if (known) {
            return known;
        }

        const hash = ContentHash.of(value);
        this.scalars.set(value, hash);
        return hash;
    }

    private ofList(field: FieldDescriptor, value: unknown): ContentHash {
        if (!Array.isArray(value)) {
            return this.ofScalar(value);
        }

        return this.remember(this.lists, field, value, () => {
            const items = value.map(item => this.ofItem(field, item));
            return ContentHash.ofList(items);
        });
    }

    private hashBlock(field: FieldDescriptor, block: Block): ContentHash {
        const value = FieldValue.from(block);
        const fields = field.childFieldsFor(value);

        if (!fields) {
            // A block the model cannot describe, such as one of a retired template: everything
            // but its own id, since nothing says which of the ids inside it are identity.
            const { _id: _ignored, ...content } = block;
            return ContentHash.of(content);
        }

        const hashes = this.ofFields(fields, block);
        const templateId = field.isDynamicZone() ? value.templateId() : undefined;
        return ContentHash.ofBlock(hashes, templateId);
    }

    private remember<K extends object>(
        memo: Memo<K>,
        key: K,
        value: object,
        compute: () => ContentHash
    ): ContentHash {
        let byValue = memo.get(key);
        if (!byValue) {
            byValue = new WeakMap();
            memo.set(key, byValue);
        }

        const known = byValue.get(value);
        if (known) {
            return known;
        }

        const hash = compute();
        byValue.set(value, hash);
        return hash;
    }
}
