/** The notice after a copy was detached: "<title> (<language>) is now its own menu." */
export class DetachCopyText {
    public static of(title: string, languageLabel: string): string {
        return `${title} (${languageLabel}) is now its own menu.`;
    }
}
