import { makeAutoObservable } from "mobx";
import { LocalStorage } from "@webiny/app/features/localStorage";
import { PreviewPanesPresenter as Abstraction } from "./abstractions.js";

/** How long the panes slide when one opens or closes. Matches `CollapsibleSidePanel`. */
const SLIDE_MS = 200;

const FORM_KEY = "cms-entry-editor/form-panel/open";
const PREVIEW_KEY = "cms-entry-editor/preview-panel/open";

class PreviewPanesPresenterImpl implements Abstraction.Interface {
    private formOpen: boolean;
    private previewOpen: boolean;
    private sliding = false;
    private formPane: Abstraction.Pane | null = null;
    private previewPane: Abstraction.Pane | null = null;
    private slideTimer: ReturnType<typeof setTimeout> | null = null;

    constructor(private readonly localStorage: LocalStorage.Interface) {
        // Panes start open; only a saved `false` closes one.
        this.formOpen = localStorage.get<boolean>(FORM_KEY) !== false;
        this.previewOpen = localStorage.get<boolean>(PREVIEW_KEY) !== false;
        makeAutoObservable<PreviewPanesPresenterImpl, "formPane" | "previewPane" | "slideTimer">(
            this,
            { formPane: false, previewPane: false, slideTimer: false }
        );
    }

    get vm(): Abstraction.ViewModel {
        return {
            formOpen: this.formOpen,
            previewOpen: this.previewOpen,
            sliding: this.sliding
        };
    }

    attach(form: Abstraction.Pane | null, preview: Abstraction.Pane | null) {
        if (!this.formOpen && !this.previewOpen) {
            this.setOpen("form", true);
        }
        if (preview && !this.previewOpen && !preview.isCollapsed()) {
            preview.collapse();
        }
        if (form && !this.formOpen && !form.isCollapsed()) {
            form.collapse();
        }
        if (form && this.formOpen && form.isCollapsed()) {
            form.expand();
        }
        // Set last, so the resize events the calls above cause don't overwrite the saved states.
        this.formPane = form;
        this.previewPane = preview;
    }

    detach() {
        this.formPane = null;
        this.previewPane = null;
        this.stopSliding();
    }

    open(pane: Abstraction.PaneName) {
        const target = this.paneOf(pane);
        if (!target) {
            return;
        }
        this.startSliding();
        target.expand();
    }

    collapse(pane: Abstraction.PaneName) {
        const target = this.paneOf(pane);
        if (!target) {
            return;
        }
        this.startSliding();
        const other = this.paneOf(pane === "form" ? "preview" : "form");
        if (other?.isCollapsed()) {
            other.expand();
        }
        target.collapse();
    }

    syncFromPanes() {
        if (this.formPane) {
            const formCollapsed = this.formPane.isCollapsed();
            this.setOpen("form", !formCollapsed);
        }
        if (this.previewPane) {
            const previewCollapsed = this.previewPane.isCollapsed();
            this.setOpen("preview", !previewCollapsed);
        }
    }

    private paneOf(pane: Abstraction.PaneName) {
        if (pane === "form") {
            return this.formPane;
        }
        return this.previewPane;
    }

    private setOpen(pane: Abstraction.PaneName, open: boolean) {
        if (pane === "form" && this.formOpen !== open) {
            this.formOpen = open;
            this.localStorage.set(FORM_KEY, open);
        }
        if (pane === "preview" && this.previewOpen !== open) {
            this.previewOpen = open;
            this.localStorage.set(PREVIEW_KEY, open);
        }
    }

    private startSliding() {
        if (this.slideTimer) {
            clearTimeout(this.slideTimer);
        }
        this.sliding = true;
        this.slideTimer = setTimeout(() => this.stopSliding(), SLIDE_MS);
    }

    private stopSliding() {
        if (this.slideTimer) {
            clearTimeout(this.slideTimer);
            this.slideTimer = null;
        }
        this.sliding = false;
    }
}

export const PreviewPanesPresenter = Abstraction.createImplementation({
    implementation: PreviewPanesPresenterImpl,
    dependencies: [LocalStorage]
});
