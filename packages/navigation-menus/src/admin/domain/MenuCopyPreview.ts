/** What a new language copy would hold, read before the copy is created. */
export interface MenuCopyPreview {
    nodes: number;
    mapped: number;
    missingTranslation: number;
    needsTranslation: number;
    languageTaken: boolean;
}
