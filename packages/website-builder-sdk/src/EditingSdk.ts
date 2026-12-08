"use client";
import type { ComponentGroup } from "./types.js";
import type { Document } from "./types.js";
import type { GetLayoutParams } from "./types.js";
import type { IContentSdk } from "./types.js";
import type { ListPagesOptions } from "./types.js";
import type { ListPagesResult } from "./types.js";
import type { PublicLayout } from "./types.js";
import type { PublicPage } from "./types.js";
import { Messenger } from "./messenger/index.js";
import { MessageOrigin } from "./messenger/index.js";
import { logger } from "./Logger.js";
import { PreviewViewport } from "./PreviewViewport.js";
import { viewportManager } from "./ViewportManager.js";
import type { ComponentRegistry } from "./ComponentRegistry.js";
import { componentRegistry } from "./ComponentRegistry.js";
import { functionConverter } from "./FunctionConverter.js";
import type { DocumentStoreManager } from "~/DocumentStoreManager.js";
import { documentStoreManager } from "~/DocumentStoreManager.js";
import type { DocumentStore } from "~/DocumentStore.js";
import { PreviewDocument } from "./PreviewDocument.js";
import { ElementSelection } from "./ElementSelection.js";
import { hashObject } from "~/HashObject.js";
import type { WebsiteBuilderTheme } from "~/types/WebsiteBuilderTheme.js";

export type EditingSdkState = {
    componentRegistry?: ComponentRegistry;
    documentStoreManager?: DocumentStoreManager;
};

export class EditingSdk implements IContentSdk {
    public readonly messenger: Messenger;
    private positionReportingEnabled = false;
    private previewViewport: PreviewViewport | null = null;
    private liveSdk: IContentSdk;
    private documentStore: DocumentStore<PublicPage>;
    private previewDocument: PreviewDocument;
    private elementSelection = new ElementSelection();
    private lastBoxesHash = 0;

    constructor(liveSdk: IContentSdk, theme: WebsiteBuilderTheme, state: EditingSdkState = {}) {
        this.liveSdk = liveSdk;
        const registry = state.componentRegistry ?? componentRegistry;
        const stores = state.documentStoreManager ?? documentStoreManager;

        const source = new MessageOrigin(() => window, window.location.origin);
        const target = new MessageOrigin(() => window.parent, this.getReferrerOrigin());

        this.previewDocument = PreviewDocument.createFromWindow();

        this.documentStore = stores.getStore<PublicPage>(this.previewDocument.getId());

        this.messenger = new Messenger(source, target, "wb.editor.*");

        registry.onRegister(reg => {
            this.messenger.send("preview.component.register", reg.component.manifest);
        });

        this.setupListeners();

        this.messenger.send("preview.ready", true);

        if (theme) {
            this.messenger.send("preview.theme", { theme });
        }

        this.disableLinks();
    }

    public async getPage(path: string): Promise<PublicPage | null> {
        if (!this.previewDocument.matches({ type: "page", path })) {
            return this.liveSdk.getPage(path);
        }

        await this.documentStore.waitForDocument();
        return this.documentStore.getDocument();
    }

    /**
     * The document open in the editor, whatever its type (a page, a layout, ...).
     */
    public async getEditedDocument(): Promise<Document | null> {
        await this.documentStore.waitForDocument();
        return this.documentStore.getDocument();
    }

    // Content rendered by slug in a layout isn't edited here: the layout comes as published.
    public getLayout(params: GetLayoutParams): Promise<PublicLayout | null> {
        return this.liveSdk.getLayout(params);
    }

    public async listPages(options?: ListPagesOptions): Promise<ListPagesResult> {
        return this.liveSdk.listPages(options);
    }

    /**
     * Whether the element, or an element inside it, is selected in the editor. Observable.
     */
    public isElementSelected(id: string): boolean {
        return this.elementSelection.isSelected(id, this.documentStore.getDocument());
    }

    registerComponentGroup(group: ComponentGroup) {
        this.messenger.send("preview.componentGroup.register", {
            ...group,
            filter: group.filter ? functionConverter.serialize(group.filter) : undefined
        });
    }

    private getReferrerOrigin(): string {
        try {
            const searchParams = new URLSearchParams(window.location.search);
            return searchParams.get("wb.referrer")!;
        } catch {
            return "";
        }
    }

    private setupListeners() {
        if (!this.messenger) {
            return;
        }

        this.messenger.on("document.set", data => {
            this.documentStore.setDocument(data);

            if (!this.positionReportingEnabled) {
                // Initialize position reporting
                this.initPositionReporting();
            }
        });

        this.messenger.on("element.set", data => {
            this.documentStore.updateElement(data.id, data.patch);
        });

        this.messenger.on("document.patch", patch => {
            this.documentStore.applyPatch(patch);
        });

        this.messenger.on("element.selected", ({ id }) => {
            this.elementSelection.select(id);
        });

        this.messenger.on("element.deselected", () => {
            this.elementSelection.deselect();
        });
    }

    private initPositionReporting(): void {
        if (this.positionReportingEnabled) {
            return;
        }

        // Initialize element positions tracker
        this.previewViewport = new PreviewViewport();

        // Add event listeners
        viewportManager.onViewportChangeStart(() => {
            if (this.messenger) {
                this.messenger.send("preview.viewport.change.start");
            }
        });

        viewportManager.onViewportChangeEnd(() => {
            if (this.messenger) {
                this.messenger.send("preview.viewport.change.end");
            }
        });

        // Enable position reporting by default
        this.positionReportingEnabled = true;

        // Report positions periodically
        setInterval(() => this.reportBoxes(), 300);
    }

    private reportBoxes(): void {
        if (!this.messenger || !this.previewViewport) {
            logger.warn("No messenger or preview viewport. Skipping position reporting.");
            return;
        }

        const newBoxes = this.previewViewport.getBoxes();
        const layout = this.previewViewport.getLayout();
        const hash = hashObject.hash({ boxes: newBoxes, layout });
        if (hash === this.lastBoxesHash) {
            return;
        }

        this.lastBoxesHash = hash;
        // Send positions to the editor
        this.messenger.send("preview.viewport", {
            boxes: this.previewViewport.getBoxes(),
            viewport: this.previewViewport.getViewport(),
            layout
        });
    }

    private disableLinks() {
        // Intercept link clicks when we're in the editing mode (loaded via iframe from the editor).
        document.addEventListener(
            "click",
            event => {
                const target = event.target as HTMLElement;

                // Check if the clicked element or any of its ancestors is a link
                const anchor = target.closest("a");

                if (anchor && anchor.href) {
                    event.preventDefault();
                    event.stopPropagation();
                }
            },
            // https://developer.mozilla.org/en-US/docs/Web/API/EventTarget/addEventListener#usecapture
            true
        );
    }
}
