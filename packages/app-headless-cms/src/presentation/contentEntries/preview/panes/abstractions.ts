import { createAbstraction } from "@webiny/feature/admin";

/** One pane of the split view, as `react-resizable-panels` hands it out through `usePanelRef`. */
export interface IPreviewPane {
    collapse(): void;
    expand(): void;
    isCollapsed(): boolean;
}

export type PreviewPaneName = "form" | "preview";

export interface IPreviewPanesViewModel {
    formOpen: boolean;
    previewOpen: boolean;
    /** True while a pane slides open or closed, so the panes animate then and not while dragging. */
    sliding: boolean;
}

export interface IPreviewPanesPresenter {
    readonly vm: IPreviewPanesViewModel;
    /**
     * Takes the two panes once they are mounted and applies the saved open states to them. The split
     * view restores its own saved sizes first, which can disagree (another window size, a cleared
     * layout); the open states win. Both saved closed opens the form, so something is always shown.
     */
    attach(form: IPreviewPane | null, preview: IPreviewPane | null): void;
    /** Forgets the panes and stops a running slide. */
    detach(): void;
    /** Opens a pane, sliding it. */
    open(pane: PreviewPaneName): void;
    /** Collapses a pane, sliding it. If the other pane is collapsed, it opens. */
    collapse(pane: PreviewPaneName): void;
    /**
     * Reads which panes are collapsed after the split view resized them (a slide, or the user
     * dragging the handle) and saves the open states.
     */
    syncFromPanes(): void;
}

export const PreviewPanesPresenter = createAbstraction<IPreviewPanesPresenter>(
    "CmsContentEntries/PreviewPanesPresenter"
);

export namespace PreviewPanesPresenter {
    export type Interface = IPreviewPanesPresenter;
    export type ViewModel = IPreviewPanesViewModel;
    export type Pane = IPreviewPane;
    export type PaneName = PreviewPaneName;
}
