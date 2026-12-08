// This file is identical to the React version — it is a pure-TypeScript MobX
// class with no framework-specific code, so it can be shared as-is.
"use client";
import { makeAutoObservable } from "mobx";
import { observable } from "mobx";
import { toJS } from "mobx";
import type { DocumentStore } from "@webiny/website-builder-sdk";
import { jsonPatch } from "@webiny/website-builder-sdk";
import { type EditingSdk } from "@webiny/website-builder-sdk";
import { type DocumentElement } from "@webiny/website-builder-sdk";

export class EditingElementRendererPresenter {
    private element: DocumentElement;
    private listeners: Array<() => void> = [];
    private documentStore: DocumentStore;
    private readonly editingSdk: EditingSdk | undefined;

    constructor(documentStore: DocumentStore, editingSdk: EditingSdk | undefined) {
        this.documentStore = documentStore;
        this.element = observable({}) as DocumentElement;
        this.editingSdk = editingSdk;
        makeAutoObservable(this);
    }

    get vm() {
        return {
            element: toJS(this.element)
        };
    }

    init(element: DocumentElement) {
        this.element = element;
        this.setupPreview();
    }

    dispose() {
        this.listeners.forEach(fn => fn());
    }

    private setupPreview() {
        const element = this.element;
        if (!element) {
            return;
        }

        const { id } = element;

        if (this.editingSdk) {
            this.listeners.push(
                this.editingSdk.messenger.on(`element.patch.${id}`, patch => {
                    this.documentStore.updateDocument(document => {
                        // An element can be stored without bindings (e.g., a layout's main content area).
                        document.bindings[id] ??= {};
                        jsonPatch.applyPatch(document.bindings[id], patch, false, true);
                    });
                })
            );
        }
    }
}
