import type { IModelPanelViewModel } from "~/admin/editor/presentation/modelPanel/abstractions.js";

// The panel of a ready CMS editor with one model row and no open model; a test overrides what it asserts on.
export const createModelPanelVm = (
    overrides: Partial<IModelPanelViewModel> = {}
): IModelPanelViewModel => {
    return {
        label: "Content models",
        showSearch: true,
        search: "",
        showFilter: true,
        filter: "all",
        rows: [
            {
                modelId: "article",
                name: "Article",
                subLine: "No workflow",
                bound: false,
                unsaved: false,
                active: false,
                actionsDisabled: false
            }
        ],
        loading: false,
        loadingMore: false,
        hasMore: false,
        emptyText: null,
        error: null,
        ...overrides
    };
};
