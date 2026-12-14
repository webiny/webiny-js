import { useMemo } from "react";
import { useContainer } from "@webiny/app";
import type { Container } from "@webiny/di";
import type { FeatureDefinition } from "@webiny/feature/admin";

// Each remount appends a registration and builds a new singleton; the old ones stay referenced by the container.
const registered = new WeakMap<Container, Set<FeatureDefinition<any, []>>>();

export const useRegisterFeaturesOnce = (features: FeatureDefinition<any, []>[]) => {
    const container = useContainer();

    useMemo(() => {
        let done = registered.get(container);
        if (!done) {
            done = new Set();
            registered.set(container, done);
        }
        for (const feature of features) {
            if (done.has(feature)) {
                continue;
            }
            feature.register(container);
            done.add(feature);
        }
    }, [container, features]);
};
