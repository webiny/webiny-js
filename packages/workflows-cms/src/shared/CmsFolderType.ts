const CMS_FOLDER_TYPE = /^cms:([a-zA-Z0-9_-]+)$/;

export class CmsFolderType {
    private constructor(public readonly modelId: string) {}

    public static forModel(modelId: string): CmsFolderType {
        return new CmsFolderType(modelId);
    }

    public static parse(type: string): CmsFolderType | null {
        const matched = type.match(CMS_FOLDER_TYPE);
        return matched ? new CmsFolderType(matched[1]) : null;
    }

    public toString(): string {
        return `cms:${this.modelId}`;
    }
}
