const CMS_NAMESPACE = /^cms\.([a-zA-Z0-9_-]+)$/;

export class CmsNamespace {
    private constructor(public readonly modelId: string) {}

    public static fromModelId(modelId: string): CmsNamespace {
        return new CmsNamespace(modelId);
    }

    public static forModel(model: { modelId: string; isPrivate?: boolean }): CmsNamespace | null {
        return model.isPrivate ? null : CmsNamespace.fromModelId(model.modelId);
    }

    public static parse(value: string): CmsNamespace | null {
        const matched = value.match(CMS_NAMESPACE);
        return matched ? new CmsNamespace(matched[1]) : null;
    }

    public toString(): string {
        return `cms.${this.modelId}`;
    }
}
