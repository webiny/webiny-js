export class CmsWatchIds {
    static entry(entryId: string): string {
        return `cms:entry:${entryId}`;
    }

    static model(modelId: string): string {
        return `cms:model:${modelId}`;
    }

    static modelDef(modelId: string): string {
        return `cms:modelDef:${modelId}`;
    }
}
