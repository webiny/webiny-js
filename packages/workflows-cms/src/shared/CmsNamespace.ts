// The strict form of a CMS review namespace: `cms.<modelId>`.
const CMS_NAMESPACE = /^cms\.([a-zA-Z0-9_-]+)$/;

// The review namespace of a CMS model's entries, e.g. "cms.article" (D15).
export class CmsNamespace {
    private constructor(public readonly modelId: string) {}

    public static fromModelId(modelId: string): CmsNamespace {
        return new CmsNamespace(modelId);
    }

    /*
     * The namespace of a model's entries: `null` for private models (Website Builder pages, the
     * workflows' own models), R51, R52.
     */
    public static forModel(model: { modelId: string; isPrivate?: boolean }): CmsNamespace | null {
        return model.isPrivate ? null : CmsNamespace.fromModelId(model.modelId);
    }

    // `null` for any value that is not a `cms.<modelId>` namespace.
    public static parse(value: string): CmsNamespace | null {
        const matched = value.match(CMS_NAMESPACE);
        return matched ? new CmsNamespace(matched[1]) : null;
    }

    public toString(): string {
        return `cms.${this.modelId}`;
    }
}
