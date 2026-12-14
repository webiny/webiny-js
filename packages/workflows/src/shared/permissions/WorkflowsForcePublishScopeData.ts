// The apps and targets a `forcePublish` permission covers.
export interface WorkflowsForcePublishScopeData {
    // The app, for example `cms` or `wb`.
    app: string;
    // Target ids of the app (model ids, `page`), or `["*"]` for every target of the app.
    targets: string[];
}
