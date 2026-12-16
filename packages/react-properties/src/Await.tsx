import React, { useEffect, useRef, useState } from "react";
import { useAsyncProperties } from "./AsyncProperties.js";

interface AwaitProps<T> {
    fn: () => Promise<T>;
    children: (value: T) => React.ReactNode;
}

export function Await<T>({ fn, children }: AwaitProps<T>) {
    const async = useAsyncProperties();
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

    if (result && "data" in result) {
        return <>{children(result.data)}</>;
    }

    return null;
}
