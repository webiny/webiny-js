// The strict form of an ACO folder type of CMS entries: `cms:<modelId>`.
const CMS_FOLDER_TYPE = /^cms:([a-zA-Z0-9_-]+)$/;

// The ACO folder type of a CMS model's entries, e.g. "cms:article".
export class CmsFolderType {
    private constructor(public readonly modelId: string) {}

    public static forModel(modelId: string): CmsFolderType {
        return new CmsFolderType(modelId);
    }

    // `null` for any type that is not a `cms:<modelId>` folder type (e.g. "wb:page").
    public static parse(type: string): CmsFolderType | null {
        const matched = type.match(CMS_FOLDER_TYPE);
        return matched ? new CmsFolderType(matched[1]) : null;
    }

    public toString(): string {
        return `cms:${this.modelId}`;
    }
}
