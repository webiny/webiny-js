import { createHash } from "node:crypto";
import { CanonicalValue } from "./CanonicalValue.js";

/**
 * A hash of a value's content.
 *
 * A value is hashed as it is, `_id`s included: only the model knows which `_id` names an item
 * rather than holding data, so leaving identity out is `ContentHasher`'s job. A block's or a list's
 * hash is built from its parts' hashes, so each part is serialised and digested once, however deep
 * it sits.
 *
 * Equal hashes let the differ skip a subtree without descending into it. Hashes are compared within
 * one save and never stored, so there is nothing to salt. They are 128 bits of a SHA-256, which
 * keeps collisions out of reach: a collision would hide a change.
 */
export class ContentHash {
    private static readonly LENGTH = 32;
    /** Not hex, so no digest can equal it. */
    private static readonly ABSENT = "~";

    private constructor(private readonly digest: string) {}

    /** No value: `undefined`, `null`, `""`, `[]` and anything holding only those. */
    static absent(): ContentHash {
        return new ContentHash(ContentHash.ABSENT);
    }

    /** A value hashed whole, with every key it holds. */
    static of(value: unknown): ContentHash {
        const canonical = CanonicalValue.of(value);
        if (canonical.isAbsent()) {
            return ContentHash.absent();
        }
        return ContentHash.digestOf(canonical.toString());
    }

    /**
     * A block from its fields' hashes. Absent when every field is and no template names it: a
     * block holding nothing is no block. A template alone is content, since adding an empty block
     * of it is a change.
     */
    static ofBlock(fields: Map<string, ContentHash>, templateId?: string): ContentHash {
        const entries: string[] = [];

        for (const fieldId of [...fields.keys()].sort()) {
            const hash = fields.get(fieldId)!;
            if (hash.isAbsent()) {
                continue;
            }
            entries.push(`${JSON.stringify(fieldId)}:${hash.digest}`);
        }

        if (entries.length === 0 && templateId === undefined) {
            return ContentHash.absent();
        }

        // `#` starts no `CanonicalValue`, so a composed hash never equals a value's.
        const template = templateId === undefined ? "" : JSON.stringify(templateId);
        return ContentHash.digestOf(`#o${template}{${entries.join(",")}}`);
    }

    /** A list from its items' hashes, in order. Absent items keep their place. */
    static ofList(items: ContentHash[]): ContentHash {
        if (items.length === 0) {
            return ContentHash.absent();
        }
        const digests = items.map(item => item.digest);
        return ContentHash.digestOf(`#a[${digests.join(",")}]`);
    }

    isAbsent(): boolean {
        return this.digest === ContentHash.ABSENT;
    }

    equals(other: ContentHash): boolean {
        return this.digest === other.digest;
    }

    toString(): string {
        return this.digest;
    }

    private static digestOf(content: string): ContentHash {
        const digest = createHash("sha256").update(content).digest("hex");
        return new ContentHash(digest.slice(0, ContentHash.LENGTH));
    }
}
