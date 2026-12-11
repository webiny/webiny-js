/**
 * The part of a CMS entry a signature is made of. Structural rather than `CmsContentEntry`, so the
 * domain doesn't import the CMS.
 */
export interface WrittenTarget {
    id?: string | null;
    savedOn?: string | null;
    revisionSavedOn?: string | null;
    revisionLastPublishedOn?: string | null;
    meta?: { status?: string | null } | null;
}

/**
 * A value that changes whenever the entry has been written, which is how the timeline learns a save
 * happened: capture is server-side, and the entry form publishes no after-save event to hook.
 * Every entry mutation returns the saved entry and the form replaces its copy with it.
 *
 * Each part covers an action the form can take that writes a record:
 *
 * - `id`: a save against a locked revision creates a new revision.
 * - `revisionSavedOn`, `savedOn`: an ordinary save.
 * - `meta.status`: publish and unpublish.
 * - `revisionLastPublishedOn`: republishing, where the status stays `published`.
 *
 * No entry is an empty signature, so an unsaved form has a stable one.
 */
export class WriteSignature {
    private constructor(private readonly value: string) {}

    static of(target: WrittenTarget | null | undefined): WriteSignature {
        if (!target) {
            return new WriteSignature("");
        }

        const parts = [
            target.id ?? "",
            target.savedOn ?? "",
            target.revisionSavedOn ?? "",
            target.revisionLastPublishedOn ?? "",
            target.meta?.status ?? ""
        ];

        return new WriteSignature(parts.join("|"));
    }

    equals(other: WriteSignature): boolean {
        return this.value === other.value;
    }

    toString(): string {
        return this.value;
    }
}
