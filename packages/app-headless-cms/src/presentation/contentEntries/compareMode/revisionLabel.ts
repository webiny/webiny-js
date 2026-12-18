import { statuses } from "~/admin/constants.js";
import type { CmsContentEntryRevision } from "~/types.js";
import type { CompareModePresenter } from "./abstractions.js";

const statusLabels: Record<string, string> = statuses;

/** "v1 · Published" */
export const revisionLabel = (revision: CmsContentEntryRevision): string => {
    const status = statusLabels[revision.meta.status] || revision.meta.status;
    return `v${revision.meta.version} · ${status}`;
};

/** The open revision as "v2", or "" while it is not known. */
export const currentLabel = (version: number | undefined): string => {
    return version ? `v${version}` : "";
};

/** The baseline revision as "v1", or "" while there is none. */
export const baselineLabel = (vm: CompareModePresenter.ViewModel): string => {
    const baseline = vm.baselineOptions.find(revision => revision.id === vm.baselineRevisionId);
    return baseline ? `v${baseline.meta.version}` : "";
};
