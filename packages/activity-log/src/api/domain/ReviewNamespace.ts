// The namespace of a reviewed record, such as `cms.article`. Only Headless CMS entries have a timeline, so only
// `cms.<modelId>` namespaces are recorded; any other namespace (a Website Builder page) is not.
export class ReviewNamespace {
    private static readonly CMS = /^cms\.([a-zA-Z0-9_-]+)$/;

    private constructor(private readonly value: string) {}

    static from(value: string): ReviewNamespace {
        return new ReviewNamespace(value);
    }

    isCmsEntry(): boolean {
        return ReviewNamespace.CMS.test(this.value);
    }
}
