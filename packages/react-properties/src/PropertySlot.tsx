import { createContext, useContext } from "react";
import type { PropertyStore } from "./domain/index.js";
import { getUniqueId } from "./utils.js";

interface ReserveOptions {
    priority?: number;
    /** The slot of an enclosing `<Await>`. If it is in the same store, this slot is reserved just before it. */
    parent?: PropertySlot;
}

/**
 * A place reserved in a store's order by an `<Await>`. Properties rendered inside the `<Await>`
 * are inserted just before it, so they land where the `<Await>` is written, not at the end.
 */
export class PropertySlot {
    private readonly store: PropertyStore;
    private readonly id: string;

    private constructor(store: PropertyStore, id: string) {
        this.store = store;
        this.id = id;
    }

    static reserve(store: PropertyStore, options: ReserveOptions = {}): PropertySlot {
        const slot = new PropertySlot(store, `$slot:${getUniqueId()}`);
        store.reserveSlot(slot.id, {
            priority: options.priority,
            slot: options.parent?.idFor(store)
        });
        return slot;
    }

    release(): void {
        this.store.releaseSlot(this.id);
    }

    /**
     * The id properties added to `store` should be inserted before, if this slot was reserved in
     * that store. A property that targets another store goes to the end, as before.
     */
    idFor(store: PropertyStore | undefined): string | undefined {
        return store === this.store ? this.id : undefined;
    }
}

export const PropertySlotContext = createContext<PropertySlot | undefined>(undefined);

/** The slot of the enclosing `<Await>`, if any. */
export function usePropertySlot(): PropertySlot | undefined {
    return useContext(PropertySlotContext);
}

/**
 * The slot id that properties added to `store` should be inserted before, if the enclosing
 * `<Await>` reserved one in that store.
 */
export function usePropertySlotFor(store: PropertyStore | undefined): string | undefined {
    return usePropertySlot()?.idFor(store);
}
