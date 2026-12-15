/** The watch ids of CMS entries and models. */
export class CmsWatchIds {
    /** The watch id of one CMS entry. */
    static entry(entryId: string): string {
        return `cms:entry:${entryId}`;
    }

    /** The watch id of every entry event of one CMS model. */
    static model(modelId: string): string {
        return `cms:model:${modelId}`;
    }

    /** The watch id of the definition of one CMS model. */
    static modelDef(modelId: string): string {
        return `cms:modelDef:${modelId}`;
    }
}
