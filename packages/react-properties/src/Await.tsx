import React, { useEffect, useRef, useState } from "react";
import { useAsyncProperties } from "./AsyncProperties.js";
import { useTargetProperties } from "./Properties.js";
import { usePropertyPriority } from "./PropertyPriority.js";
import { PropertySlot, PropertySlotContext, usePropertySlot } from "./PropertySlot.js";

interface AwaitProps<T> {
    fn: () => Promise<T>;
    children: (value: T) => React.ReactNode;
}

/**
 * Renders `children` with the value `fn` resolves to. Inside `<AsyncProperties>`, the properties
 * aren't reported until every `Await` has settled.
 *
 * The properties rendered by `children` mount only once the promise settles, after their siblings.
 * So that they still land where the `Await` is written, the `Await` reserves a slot in the store's
 * order when it mounts, and its children are inserted just before that slot.
 */
export function Await<T>({ fn, children }: AwaitProps<T>) {
    const async = useAsyncProperties();
    const slot = useReservedSlot();
    const [result, setResult] = useState<{ data: T } | { error: unknown } | null>(null);
    const registeredRef = useRef(false);
    const releasedRef = useRef(false);

    if (!registeredRef.current && async) {
        registeredRef.current = true;
        async.incrementPending();
    }

    /*
     * Releases what this `Await` added to the pending count, once. It happens when the result is
     * rendered, or on unmount, whichever comes first: an `Await` can be unmounted after its promise
     * settled but before the result was rendered (e.g. when it is re-keyed).
     */
    const release = () => {
        if (registeredRef.current && !releasedRef.current && async) {
            releasedRef.current = true;
            async.decrementPending();
        }
    };

    useEffect(() => {
        let cancelled = false;

        fn().then(
            data => {
                if (!cancelled) {
                    setResult({ data });
                }
            },
            error => {
                if (!cancelled) {
                    setResult({ error });
                }
            }
        );

        return () => {
            cancelled = true;
            release();
        };
    }, []);

    useEffect(() => {
        if (result !== null) {
            release();
        }
    }, [result]);

    if (!result || !("data" in result)) {
        return null;
    }

    if (!slot) {
        return <>{children(result.data)}</>;
    }

    return (
        <PropertySlotContext.Provider value={slot}>
            {children(result.data)}
        </PropertySlotContext.Provider>
    );
}

/**
 * Reserves a slot where this component is written, in the store a `<Property>` here would be added
 * to. A slot of an enclosing `Await` in the same store is reserved around this one, so nesting keeps
 * the written order. The slot is released on unmount.
 */
function useReservedSlot(): PropertySlot | undefined {
    const store = useTargetProperties()?.store;
    const parent = usePropertySlot();
    const priority = usePropertyPriority();
    // Set from the mount effect: the children that read it render only once the promise settles,
    // which is always after that effect ran.
    const [slot, setSlot] = useState<PropertySlot | undefined>(undefined);

    useEffect(() => {
        if (!store) {
            return;
        }
        const reserved = PropertySlot.reserve(store, { priority, parent });
        setSlot(reserved);

        return () => {
            reserved.release();
        };
    }, []);

    return slot;
}
