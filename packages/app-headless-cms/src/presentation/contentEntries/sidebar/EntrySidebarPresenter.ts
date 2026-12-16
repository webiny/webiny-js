import { computed } from "mobx";
import { makeAutoObservable } from "mobx";
import { LocalStorage } from "@webiny/app/features/localStorage";
import { EntrySidebarPresenter as Abstraction } from "./abstractions.js";

const OPEN_KEY = "cms-entry-editor/sidebar/open";
const WEIGHTS_KEY = "cms-entry-editor/sidebar/weights";

/** A weight below this would leave a panel only its header. */
const MIN_WEIGHT = 0.1;

type Flags = Record<string, boolean>;
type Numbers = Record<string, number>;

/** A stored record with values of one type. Anything else in it is dropped. */
const readRecord = <T>(
    value: unknown,
    isValue: (item: unknown) => item is T
): Record<string, T> => {
    const record: Record<string, T> = {};
    if (!value || typeof value !== "object") {
        return record;
    }
    for (const [key, item] of Object.entries(value)) {
        if (isValue(item)) {
            record[key] = item;
        }
    }
    return record;
};

const isBoolean = (item: unknown): item is boolean => typeof item === "boolean";
const isWeight = (item: unknown): item is number => {
    return typeof item === "number" && Number.isFinite(item) && item > 0;
};

class EntrySidebarPresenterImpl implements Abstraction.Interface {
    private definitions: Abstraction.PanelDefinition[] = [];
    /** Panels the user opened or closed. Every other panel has its default. */
    private stored: Flags;
    private weights: Numbers;
    private hidden: Flags = {};
    private badges: Record<string, number | null> = {};

    constructor(private localStorage: LocalStorage.Interface) {
        this.stored = readRecord(localStorage.get(OPEN_KEY), isBoolean);
        this.weights = readRecord(localStorage.get(WEIGHTS_KEY), isWeight);
        makeAutoObservable<EntrySidebarPresenterImpl, "localStorage">(this, {
            localStorage: false,
            vm: computed
        });
    }

    get vm(): Abstraction.ViewModel {
        const panels = this.definitions.map(definition => {
            const name = definition.name;
            return {
                name,
                open: this.isOpen(name),
                hidden: this.hidden[name] ?? false,
                badge: this.badges[name] ?? null,
                weight: this.weights[name] ?? 1
            };
        });
        const shown = panels.filter(panel => panel.open && !panel.hidden).map(panel => panel.name);
        return { panels, shown };
    }

    define(panels: Abstraction.PanelDefinition[]): void {
        this.definitions = panels;
    }

    isOpen(name: string): boolean {
        if (name in this.stored) {
            return this.stored[name];
        }
        const definition = this.definitions.find(panel => panel.name === name);
        return definition?.defaultOpen ?? false;
    }

    open(name: string): void {
        this.setOpen(name, true);
    }

    close(name: string): void {
        this.setOpen(name, false);
    }

    toggle(name: string): void {
        this.setOpen(name, !this.isOpen(name));
    }

    setHidden(name: string, hidden: boolean): void {
        this.hidden[name] = hidden;
    }

    setBadge(name: string, badge: number | null): void {
        this.badges[name] = badge;
    }

    resize(weights: Record<string, number>): void {
        const next = { ...this.weights };
        for (const [name, weight] of Object.entries(weights)) {
            next[name] = Math.max(MIN_WEIGHT, weight);
        }
        this.weights = next;
        this.localStorage.set(WEIGHTS_KEY, next);
    }

    private setOpen(name: string, open: boolean): void {
        this.stored = { ...this.stored, [name]: open };
        this.localStorage.set(OPEN_KEY, this.stored);
    }
}

export const EntrySidebarPresenter = Abstraction.createImplementation({
    implementation: EntrySidebarPresenterImpl,
    dependencies: [LocalStorage]
});
