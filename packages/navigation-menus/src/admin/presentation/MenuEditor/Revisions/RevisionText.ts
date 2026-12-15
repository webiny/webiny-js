/** Texts that name a revision by its version. */
export class RevisionText {
    public static title(version: number): string {
        return `Revision ${version}`;
    }

    /** The read-only alert of a revision view. */
    public static viewing(version: number): string {
        return `You're viewing revision ${version}. Open the latest revision to edit.`;
    }
}
