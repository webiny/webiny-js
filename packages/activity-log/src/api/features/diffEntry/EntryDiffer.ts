import { FieldPath } from "~/shared/FieldPath.js";
import { Changeset } from "~/api/domain/Changeset.js";
import { ContentHasher } from "~/api/domain/ContentHasher.js";
import type { ChangesetEntry } from "~/api/domain/types.js";
import type { FieldDescriptor } from "~/api/domain/FieldDescriptor.js";
import { FieldValue } from "~/api/domain/FieldValue.js";
import { ItemMatching } from "~/api/domain/ItemMatching.js";
import { EntryDiffer as Abstraction } from "./abstractions.js";

type Block = Record<string, unknown>;

/** One diff's state: its hashes, and the entries found so far. */
interface Walk {
    hashes: ContentHasher;
    out: ChangesetEntry[];
}

/**
 * Walks two value trees field by field.
 *
 * - **It descends only where content differs.** Every field and every list item is compared by
 *   content hash first. Each node is hashed once per diff (see `ContentHasher`), so the walk
 *   itself costs what changed.
 * - **Structural changes are one entry.** An added, removed or replaced block is reported once,
 *   not once per field inside it. A moved block is reported and still compared, because it exists
 *   on both sides: dragging a block and editing it in one save are two changes, and a reader wants
 *   both.
 */
class EntryDifferImpl implements Abstraction.Interface {
    diff(params: Abstraction.Params): Changeset {
        const walk: Walk = { hashes: new ContentHasher(), out: [] };
        const root = FieldPath.root();
        const before = params.before ?? {};
        const after = params.after ?? {};

        this.diffFields(params.fields.fields, before, after, root, walk);

        return Changeset.capped(walk.out, params.fields, params.maxEntries);
    }

    private diffFields(
        fields: FieldDescriptor[],
        before: Block,
        after: Block,
        parent: FieldPath,
        walk: Walk
    ): void {
        const beforeHashes = walk.hashes.ofFields(fields, before);
        const afterHashes = walk.hashes.ofFields(fields, after);

        for (const field of fields) {
            const beforeHash = beforeHashes.get(field.fieldId)!;
            const afterHash = afterHashes.get(field.fieldId)!;
            if (beforeHash.equals(afterHash)) {
                continue;
            }

            const beforeValue = FieldValue.from(before[field.fieldId]);
            const afterValue = FieldValue.from(after[field.fieldId]);
            const path = parent.withField(field.fieldId);

            this.diffField(field, beforeValue, afterValue, path, walk);
        }
    }

    private diffField(
        field: FieldDescriptor,
        before: FieldValue,
        after: FieldValue,
        path: FieldPath,
        walk: Walk
    ): void {
        // A list of scalars is one change: `tags`, not `tags[2]`.
        if (field.isScalar()) {
            const change = field.changeAt(path);
            walk.out.push(change);
            return;
        }

        if (field.list) {
            const beforeItems = before.asList();
            const afterItems = after.asList();
            this.diffItems(field, beforeItems, afterItems, path, walk);
            return;
        }

        const beforeBlock = before.asBlock();
        const afterBlock = after.asBlock();

        // A single nested block that appeared or disappeared as a whole.
        if (!beforeBlock || !afterBlock) {
            const operation = afterBlock ? "added" : "removed";
            const change = field.changeAt(path, operation);
            walk.out.push(change);
            return;
        }

        this.diffBlock(field, beforeBlock, afterBlock, path, walk);
    }

    private diffItems(
        field: FieldDescriptor,
        beforeItems: unknown[],
        afterItems: unknown[],
        path: FieldPath,
        walk: Walk
    ): void {
        const contentOf = (item: unknown) => walk.hashes.ofItem(field, item);
        const matching = ItemMatching.between(beforeItems, afterItems, contentOf);

        for (const beforeIndex of matching.removed) {
            const item = FieldValue.from(beforeItems[beforeIndex]);
            const itemId = item.itemId();
            const itemPath = path.withListItem(itemId, beforeIndex);
            const change = field.changeAt(itemPath, "removed");
            walk.out.push(change);
        }

        for (const afterIndex of matching.added) {
            const item = FieldValue.from(afterItems[afterIndex]);
            const itemId = item.itemId();
            const itemPath = path.withListItem(itemId, afterIndex);
            const change = field.changeAt(itemPath, "added");
            walk.out.push(change);
        }

        for (const pair of matching.pairs) {
            const beforeItem = beforeItems[pair.beforeIndex];
            const afterItem = afterItems[pair.afterIndex];
            const before = FieldValue.from(beforeItem);
            const after = FieldValue.from(afterItem);
            const itemId = after.itemId();
            const itemPath = path.withListItem(itemId, pair.afterIndex);

            if (!pair.inOrder) {
                const move = field.changeAt(itemPath, "moved");
                walk.out.push(move);
            }

            if (contentOf(beforeItem).equals(contentOf(afterItem))) {
                continue;
            }

            const beforeBlock = before.asBlock();
            const afterBlock = after.asBlock();

            if (!beforeBlock || !afterBlock) {
                const change = field.changeAt(itemPath);
                walk.out.push(change);
                continue;
            }

            this.diffBlock(field, beforeBlock, afterBlock, itemPath, walk);
        }
    }

    /**
     * Compares one block with its counterpart.
     *
     * A dynamic-zone block whose template changed was replaced, not edited: its old and new fields
     * are different fields, and listing them would describe a form nobody filled in. A block whose
     * template the model no longer defines is reported as changed rather than dropped.
     */
    private diffBlock(
        field: FieldDescriptor,
        before: Block,
        after: Block,
        path: FieldPath,
        walk: Walk
    ): void {
        const beforeValue = FieldValue.from(before);
        const afterValue = FieldValue.from(after);

        if (field.isDynamicZone() && beforeValue.templateId() !== afterValue.templateId()) {
            const replacement = field.changeAt(path, "replaced");
            walk.out.push(replacement);
            return;
        }

        const childFields = field.childFieldsFor(afterValue);

        if (!childFields) {
            const change = field.changeAt(path);
            walk.out.push(change);
            return;
        }

        this.diffFields(childFields, before, after, path, walk);
    }
}

export const EntryDiffer = Abstraction.createImplementation({
    implementation: EntryDifferImpl,
    dependencies: []
});
