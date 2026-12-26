import debounce from "lodash/debounce.js";
import type { Property } from "../Properties.js";

interface AddPropertyOptions {
    after?: string;
    before?: string;
    priority?: number;
    /**
     * A slot reserved with `reserveSlot`. Without `before` / `after`, the property is inserted just
     * before that slot instead of at the end of the order.
     */
    slot?: string;
}

interface ReserveSlotOptions {
    priority?: number;
    /** A slot that encloses this one: the new slot is reserved just before it. */
    slot?: string;
}

type Operation =
    | { type: "add"; property: Property; options: AddPropertyOptions }
    | { type: "remove"; id: string }
    | { type: "replace"; oldId: string; newProperty: Property }
    | { type: "reserveSlot"; id: string; options: ReserveSlotOptions }
    | { type: "releaseSlot"; id: string; priority: number };

type Listener = (properties: Property[]) => void;

/**
 * Adds and slot reservations are processed in priority order. A slot's release carries the priority
 * the slot was reserved with, so it never sorts ahead of its own reservation. Every other operation
 * counts as 0.
 */
const getOperationPriority = (op: Operation): number => {
    if (op.type === "add" || op.type === "reserveSlot") {
        return op.options.priority ?? 0;
    }
    if (op.type === "releaseSlot") {
        return op.priority;
    }
    return 0;
};

export class PropertyStore {
    private map = new Map<string, Property>();
    private order: string[] = [];
    private queue: Operation[] = [];
    private listeners = new Set<Listener>();
    private priorities = new Map<string, number>();
    /** Properties that were explicitly positioned via before/after. */
    private positioned = new Set<string>();
    /**
     * before/after placements whose target wasn't in the order when they were applied, keyed by
     * the waiting property. They're applied again once the target is added.
     */
    private pendingPlacements = new Map<string, { target: string; position: "before" | "after" }>();

    /**
     * Synchronous lookup map — written immediately on addProperty (before debounce),
     * so useAncestor can find properties during render.
     */
    private lookup = new Map<string, Property>();

    /**
     * How many mounted registrations currently add each ID. Several `<Property>`
     * elements can share an ID (e.g. a parent like `browser` used by many config
     * components), and the property must stay until the last of them unmounts.
     */
    private registrations = new Map<string, number>();

    /** The priority each slot was reserved with, until it is released. */
    private slotPriorities = new Map<string, number>();

    private scheduleFlush = debounce(() => {
        this.processQueue();
    }, 0);

    notify(): void {
        this.scheduleFlush.cancel();
        if (this.queue.length > 0) {
            this.processQueue();
        } else {
            const properties = this.allProperties;
            for (const listener of this.listeners) {
                listener(properties);
            }
        }
    }

    get allProperties(): Property[] {
        return this.order.filter(id => this.map.has(id)).map(id => this.map.get(id)!);
    }

    subscribe(listener: Listener): () => void {
        this.listeners.add(listener);
        return () => {
            this.listeners.delete(listener);
        };
    }

    /**
     * Returns properties that are children of the given parent ID.
     * Reads from the synchronous lookup map, so it works during render
     * before the debounced queue has flushed.
     */
    getChildrenOf(parentId: string): Property[] {
        return Array.from(this.lookup.values()).filter(p => p.parent === parentId);
    }

    /**
     * Find a property by ID from the synchronous lookup map.
     */
    getById(id: string): Property | undefined {
        return this.lookup.get(id);
    }

    /**
     * Register a property in the synchronous lookup map during render,
     * so useAncestor can find it before the debounced queue flushes.
     */
    registerLookup(property: Property): void {
        if (this.lookup.has(property.id)) {
            const existing = this.lookup.get(property.id)!;
            this.lookup.set(property.id, { ...existing, ...property });
        } else {
            this.lookup.set(property.id, property);
        }
    }

    addProperty(property: Property, options: AddPropertyOptions = {}): void {
        this.registerLookup(property);
        this.registrations.set(property.id, (this.registrations.get(property.id) ?? 0) + 1);
        this.queue.push({ type: "add", property, options });
        this.scheduleFlush();
    }

    /**
     * Release one registration of a property added via `addProperty`. The property
     * is removed only when no other mounted registration of the same ID remains.
     */
    releaseProperty(id: string): void {
        const count = (this.registrations.get(id) ?? 0) - 1;
        if (count > 0) {
            this.registrations.set(id, count);
            return;
        }
        this.removeProperty(id);
    }

    /**
     * Remove a property regardless of how many registrations added it.
     */
    removeProperty(id: string): void {
        this.registrations.delete(id);
        this.lookup.delete(id);
        this.queue.push({ type: "remove", id });
        this.scheduleFlush();
    }

    /**
     * Reserve a place in the order for properties that will be added later, e.g. by an `<Await>`
     * once its promise settles. The slot is queued like any other operation, so it lands where the
     * component that reserved it is written among its siblings. Properties added with
     * `{ slot: id }` are inserted just before it, which keeps them in the order they're added.
     *
     * The slot has no property, so it never shows up in `allProperties`.
     */
    reserveSlot(id: string, options: ReserveSlotOptions = {}): void {
        this.slotPriorities.set(id, options.priority ?? 0);
        this.queue.push({ type: "reserveSlot", id, options });
        this.scheduleFlush();
    }

    releaseSlot(id: string): void {
        const priority = this.slotPriorities.get(id) ?? 0;
        this.slotPriorities.delete(id);
        this.queue.push({ type: "releaseSlot", id, priority });
        this.scheduleFlush();
    }

    replaceProperty(oldId: string, newProperty: Property): void {
        if (oldId !== newProperty.id) {
            this.registrations.delete(oldId);
        }
        this.lookup.delete(oldId);
        this.lookup.set(newProperty.id, newProperty);
        this.queue.push({ type: "replace", oldId, newProperty });
        this.scheduleFlush();
    }

    private processQueue(): void {
        if (this.queue.length === 0) {
            return;
        }

        const ops = this.queue.splice(0);

        // Stable-sort operations so that "add" ops with lower priority numbers
        // are processed first. Non-add operations and adds with default priority (0)
        // keep their original order.
        ops.sort((a, b) => getOperationPriority(a) - getOperationPriority(b));

        for (const op of ops) {
            switch (op.type) {
                case "add":
                    this.executeAdd(op.property, op.options);
                    break;
                case "remove":
                    this.executeRemove(op.id);
                    break;
                case "replace":
                    this.executeReplace(op.oldId, op.newProperty);
                    break;
                case "reserveSlot":
                    this.executeReserveSlot(op.id, op.options);
                    break;
                case "releaseSlot":
                    this.executeReleaseSlot(op.id);
                    break;
            }
        }

        // Stable-sort the order array by priority, but only for properties
        // that were NOT explicitly positioned via before/after. Explicitly
        // positioned properties keep their placement.
        this.order.sort((a, b) => {
            if (this.positioned.has(a) || this.positioned.has(b)) {
                return 0;
            }
            return (this.priorities.get(a) ?? 0) - (this.priorities.get(b) ?? 0);
        });

        const properties = this.allProperties;
        for (const listener of this.listeners) {
            listener(properties);
        }
    }

    private executeAdd(property: Property, options: AddPropertyOptions): void {
        if (options.after || options.before) {
            this.positioned.add(property.id);
        }

        const exists = this.map.has(property.id);

        if (exists) {
            // Merge into existing property. Keep the original priority so
            // that a secondary config overriding a primary property doesn't
            // cause the re-sort to move it after all primary properties.
            const existing = this.map.get(property.id)!;
            this.map.set(property.id, { ...existing, ...property });

            if (options.after) {
                this.reposition(property.id, options.after, "after");
            } else if (options.before) {
                this.reposition(property.id, options.before, "before");
            }
            return;
        }

        this.map.set(property.id, property);
        // Set priority only for new properties — not merges (handled above).
        this.priorities.set(property.id, options.priority ?? 0);

        if (options.after) {
            this.insertAfter(property.id, options.after);
        } else if (options.before) {
            this.insertBefore(property.id, options.before);
        } else {
            this.insertAtSlot(property.id, options.slot);
        }

        this.applyPendingPlacements(property.id);
    }

    /**
     * Place the properties that named `targetId` in their before/after while it wasn't in the
     * order yet.
     */
    private applyPendingPlacements(targetId: string): void {
        for (const [id, placement] of Array.from(this.pendingPlacements)) {
            if (placement.target === targetId) {
                this.reposition(id, placement.target, placement.position);
            }
        }
    }

    private executeReserveSlot(id: string, options: ReserveSlotOptions): void {
        if (this.order.includes(id)) {
            return;
        }
        this.priorities.set(id, options.priority ?? 0);
        this.insertAtSlot(id, options.slot);
    }

    private executeReleaseSlot(id: string): void {
        this.priorities.delete(id);
        this.order = this.order.filter(oid => oid !== id);
    }

    /**
     * Insert just before the given slot, or at the end when there's no slot or it isn't in the
     * order (it was never reserved in this store, or it was already released).
     */
    private insertAtSlot(id: string, slot: string | undefined): void {
        const slotIdx = slot ? this.order.indexOf(slot) : -1;
        if (slotIdx === -1) {
            this.order.push(id);
            return;
        }
        this.order.splice(slotIdx, 0, id);
    }

    private executeRemove(id: string): void {
        if (!this.map.has(id)) {
            return;
        }
        this.map.delete(id);
        this.priorities.delete(id);
        this.positioned.delete(id);
        this.pendingPlacements.delete(id);
        this.order = this.order.filter(oid => oid !== id);
        // Note: we intentionally do NOT call removeDescendants here.
        // React's component lifecycle ensures that when a parent Property
        // unmounts, all child Properties unmount too — each triggering its
        // own releaseProperty call. Calling removeDescendants would wipe
        // children that belong to OTHER still-mounted configs sharing the
        // same parent ID (e.g., id="pageSettings" used by both primary
        // and secondary configs). A shared parent ID itself only reaches
        // this point once its last registration is released.
    }

    private executeReplace(oldId: string, newProperty: Property): void {
        const idx = this.order.indexOf(oldId);
        if (idx === -1) {
            return;
        }

        this.map.delete(oldId);
        this.map.set(newProperty.id, newProperty);
        this.order[idx] = newProperty.id;
        this.removeDescendants(oldId);
        this.applyPendingPlacements(newProperty.id);
    }

    private insertBefore(id: string, before: string): void {
        if (before.endsWith("$first")) {
            this.order.unshift(id);
            return;
        }
        const targetIdx = this.order.indexOf(before);
        if (targetIdx === -1) {
            this.order.push(id);
            this.pendingPlacements.set(id, { target: before, position: "before" });
            return;
        }
        this.order.splice(targetIdx, 0, id);
    }

    private insertAfter(id: string, after: string): void {
        if (after.endsWith("$last")) {
            this.order.push(id);
            return;
        }
        const targetIdx = this.order.indexOf(after);
        if (targetIdx === -1) {
            this.order.push(id);
            this.pendingPlacements.set(id, { target: after, position: "after" });
            return;
        }
        this.order.splice(targetIdx + 1, 0, id);
    }

    private reposition(id: string, targetId: string, position: "before" | "after"): void {
        this.pendingPlacements.delete(id);
        this.order = this.order.filter(oid => oid !== id);

        if (position === "before") {
            this.insertBefore(id, targetId);
        } else {
            this.insertAfter(id, targetId);
        }
    }

    private removeDescendants(parentId: string): void {
        const children = Array.from(this.map.values()).filter(p => p.parent === parentId);
        for (const child of children) {
            this.map.delete(child.id);
            this.order = this.order.filter(oid => oid !== child.id);
            this.removeDescendants(child.id);
        }
    }
}
