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
    private disabled: Record<string, string | null> = {};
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
                disabled: this.disabled[name] ?? null,
                badge: this.badges[name] ?? null,
                weight: this.weights[name] ?? 1
            };
        });
        const shown = panels
            .filter(panel => panel.open && !panel.hidden && !panel.disabled)
            .map(panel => panel.name);
        return { panels, shown };
    }

    define(panels: Abstraction.PanelDefinition[]): void {
        this.definitions = panels;
    }

    /**
     * Open as stored or by default. A group shows one open panel at a time, so where open states
     * kept from before have two, only the first one on the rail counts. A hidden or disabled panel
     * does not take its group's place, and keeps its open state for when it can show again.
     */
    isOpen(name: string): boolean {
        if (!this.isOpenAsStored(name)) {
            return false;
        }
        if (this.isUnavailable(name)) {
            return true;
        }
        const definition = this.definitions.find(panel => panel.name === name);
        if (!definition) {
            return true;
        }
        const first = this.definitions.find(panel => {
            return (
                panel.group === definition.group &&
                !this.isUnavailable(panel.name) &&
                this.isOpenAsStored(panel.name)
            );
        });
        return first?.name === name;
    }

    open(name: string): void {
        if (this.disabled[name]) {
            return;
        }
        const definition = this.definitions.find(panel => panel.name === name);
        const others = this.definitions.filter(panel => {
            return panel.name !== name && panel.group === definition?.group;
        });
        const next = { ...this.stored, [name]: true };
        for (const other of others) {
            if (this.isOpenAsStored(other.name)) {
                next[other.name] = false;
            }
        }
        this.stored = next;
        this.localStorage.set(OPEN_KEY, this.stored);
    }

    close(name: string): void {
        this.setOpen(name, false);
    }

    toggle(name: string): void {
        if (this.isOpen(name)) {
            this.close(name);
        } else {
            this.open(name);
        }
    }

    setHidden(name: string, hidden: boolean): void {
        this.hidden[name] = hidden;
    }

    setDisabled(name: string, reason: string | null): void {
        this.disabled[name] = reason;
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

    private isUnavailable(name: string): boolean {
        return !!this.hidden[name] || !!this.disabled[name];
    }

    private isOpenAsStored(name: string): boolean {
        if (name in this.stored) {
            return this.stored[name];
        }
        const definition = this.definitions.find(panel => panel.name === name);
        return definition?.defaultOpen ?? false;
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
