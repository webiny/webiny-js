// One row of the caller's own publishing overrides: the app and the targets of it they may force publish.
export interface PublishingOverride {
    userId: string;
    app: string;
    // Target names of the app, or `["*"]` for every target.
    targets: string[];
}
