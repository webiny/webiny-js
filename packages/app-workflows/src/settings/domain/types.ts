/*
 * One person taken out of automatic assignment (spec 4.4, D105): one entry per user. `reason` is
 * shown only to people with Manage workflows or Reassign and operate; `endsOn` is the stored ISO
 * UTC instant the exclusion ends at (D43, D124), `null` for "until removed". An absent and a
 * `null` value from the server are both `null` here (R317).
 */
export interface WorkflowExclusion {
    userId: string;
    reason: string | null;
    endsOn: string | null;
}

/*
 * One user allowed to force publish in one app. `app` and the `targets` are opaque here: the app
 * packages give them meaning. `["*"]` stands for every target of the app; the list is never empty.
 */
export interface WorkflowPublishingOverride {
    userId: string;
    app: string;
    targets: string[];
}

// The tenant's workflow settings record.
export interface WorkflowSettings {
    exclusions: WorkflowExclusion[];
    publishingOverrides: WorkflowPublishingOverride[];
}

/*
 * What a save sends: each list replaces its stored list whole (D106), and a list left out stays as
 * it is.
 */
export interface WorkflowSettingsUpdate {
    exclusions?: WorkflowExclusion[];
    publishingOverrides?: WorkflowPublishingOverride[];
}
