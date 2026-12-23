import { compareStructural } from "mobx";
import { makeAutoObservable } from "mobx";
import { observableRef } from "mobx";
import type { MenuRevisionData } from "~/admin/domain/MenuDetails.js";
import type { UnsavedEdit } from "~/admin/domain/menuTree/UnsavedEdits.js";
import type { MenuDraftSaveFields } from "./MenuDraftSaveFields.js";

const TITLE_EDIT_TITLE = "Menu title";
const SETTINGS_EDIT_TITLE = "Menu settings";

export class MenuDraft {
    title = "";
    settings: Record<string, unknown> = {};
    private loadedTitle = "";
    private loadedSettings: Record<string, unknown> = {};

    constructor() {
        makeAutoObservable<MenuDraft, "loadedSettings">(this, {
            settings: observableRef,
            loadedSettings: observableRef
        });
    }

    get dirty(): boolean {
        return this.title !== this.loadedTitle || this.changedKeys.length > 0;
    }

    adopt(menu: MenuRevisionData): void {
        this.title = menu.title;
        this.settings = menu.settings;
        this.adoptLoaded(menu);
    }

    adoptLoaded(menu: MenuRevisionData): void {
        this.loadedTitle = menu.title;
        this.loadedSettings = menu.settings;
    }

    reset(): void {
        this.title = "";
        this.settings = {};
        this.loadedTitle = "";
        this.loadedSettings = {};
    }

    setTitle(title: string): void {
        this.title = title;
    }

    setSetting(key: string, value: unknown): void {
        this.settings = { ...this.settings, [key]: value };
    }

    removeSetting(key: string): void {
        if (!Object.hasOwn(this.settings, key)) {
            return;
        }
        const settings = { ...this.settings };
        delete settings[key];
        this.settings = settings;
    }

    saveFields(): MenuDraftSaveFields {
        const fields: MenuDraftSaveFields = {};
        if (this.title !== this.loadedTitle) {
            fields.title = this.title;
        }
        if (this.changedKeys.length > 0) {
            fields.settings = this.settings;
        }
        return fields;
    }

    edits(fieldLabel: (key: string) => string): UnsavedEdit[] {
        const edits: UnsavedEdit[] = [];
        if (this.title !== this.loadedTitle) {
            edits.push({
                nodeId: null,
                title: TITLE_EDIT_TITLE,
                description: `Title: ${this.title}`
            });
        }
        const changed = this.changedKeys.map(key => `${fieldLabel(key)} changed`);
        if (changed.length > 0) {
            edits.push({
                nodeId: null,
                title: SETTINGS_EDIT_TITLE,
                description: changed.join("; ")
            });
        }
        return edits;
    }

    private get changedKeys(): string[] {
        const loaded = this.loadedSettings;
        const working = this.settings;
        const keys = [...new Set([...Object.keys(loaded), ...Object.keys(working)])];
        return keys.filter(
            key =>
                !Object.hasOwn(loaded, key) ||
                !Object.hasOwn(working, key) ||
                !compareStructural(loaded[key], working[key])
        );
    }
}
