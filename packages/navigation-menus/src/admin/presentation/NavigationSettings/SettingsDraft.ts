import { compareStructural } from "mobx";
import { makeAutoObservable } from "mobx";
import { observableRef } from "mobx";
import type { NavigationSettingsData } from "~/admin/domain/settings/NavigationSettingsData.js";
import type { UpdateNavigationSettingsInput } from "~/admin/features/UpdateNavigationSettings/abstractions/index.js";
import type { SettingsLevelValues } from "~/admin/domain/settings/SettingsLevelValues.js";
import { SettingsScopeId } from "~/admin/domain/settings/SettingsScopeId.js";

type SettingsMap = Record<string, unknown>;

// Maps are replaced whole, so untouched keys (also ones without an API field) save as loaded.
export class SettingsDraft {
    private loaded: NavigationSettingsData;
    private working: NavigationSettingsData;

    private constructor(data: NavigationSettingsData) {
        this.loaded = data;
        this.working = data;
        makeAutoObservable<SettingsDraft, "loaded" | "working">(this, {
            loaded: observableRef,
            working: observableRef
        });
    }

    static from(data: NavigationSettingsData): SettingsDraft {
        return new SettingsDraft(data);
    }

    // Includes emptied maps, so their scope stays while editing.
    get languageCodes(): string[] {
        return Object.keys(this.working.languages);
    }

    get dirty(): boolean {
        return this.globalChanged || this.changedLanguages.length > 0;
    }

    values(scopeId: string): SettingsMap {
        const code = SettingsScopeId.languageCode(scopeId);
        if (code === null) {
            return this.working.global;
        }
        return this.working.languages[code] ?? {};
    }

    globalLevel(): SettingsLevelValues {
        return {
            level: "global",
            language: null,
            values: this.values(SettingsScopeId.GLOBAL)
        };
    }

    set(scopeId: string, key: string, value: unknown): void {
        this.replace(scopeId, { ...this.values(scopeId), [key]: value });
    }

    remove(scopeId: string, key: string): void {
        const values = this.values(scopeId);
        if (!Object.hasOwn(values, key)) {
            return;
        }
        const next = { ...values };
        delete next[key];
        this.replace(scopeId, next);
    }

    reset(): void {
        this.working = this.loaded;
    }

    adopt(data: NavigationSettingsData): void {
        this.loaded = data;
        this.working = data;
    }

    toInput(hash: string): UpdateNavigationSettingsInput {
        const input: UpdateNavigationSettingsInput = { hash };
        if (this.globalChanged) {
            input.global = this.working.global;
        }
        const codes = this.changedLanguages;
        if (codes.length > 0) {
            input.languages = {};
            for (const code of codes) {
                const values = this.working.languages[code] ?? {};
                input.languages[code] = Object.keys(values).length === 0 ? null : values;
            }
        }
        return input;
    }

    private get globalChanged(): boolean {
        return !compareStructural(this.loaded.global, this.working.global);
    }

    private get changedLanguages(): string[] {
        const codes = new Set([
            ...Object.keys(this.loaded.languages),
            ...Object.keys(this.working.languages)
        ]);
        return Array.from(codes).filter(code => {
            const before = this.loaded.languages[code] ?? {};
            const after = this.working.languages[code] ?? {};
            return !compareStructural(before, after);
        });
    }

    private replace(scopeId: string, values: SettingsMap): void {
        const code = SettingsScopeId.languageCode(scopeId);
        if (code === null) {
            this.working = { ...this.working, global: values };
            return;
        }
        this.working = {
            ...this.working,
            languages: { ...this.working.languages, [code]: values }
        };
    }
}
