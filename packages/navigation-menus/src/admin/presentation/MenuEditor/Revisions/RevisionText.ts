export class RevisionText {
    public static title(version: number): string {
        return `Revision ${version}`;
    }

    public static viewing(version: number): string {
        return `You're viewing revision ${version}. Open the latest revision to edit.`;
    }
}
