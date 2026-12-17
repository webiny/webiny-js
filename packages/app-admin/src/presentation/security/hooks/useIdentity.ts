import { useEffect, useState } from "react";
import { autorun } from "mobx";
import type { Identity } from "~/domain/Identity.js";
import { useFeature } from "@webiny/app";
import { IdentityContextFeature } from "~/features/security/IdentityContext/feature.js";

export interface IUseIdentityReturn {
    identity: Identity;
    isAuthenticated: boolean;
}

export function useIdentity(): IUseIdentityReturn {
    const { identityContext } = useFeature(IdentityContextFeature);

    const [identity, setIdentity] = useState<Identity>(identityContext.getIdentity());
    const [isAuthenticated, setIsAuthenticated] = useState(identity.isAuthenticated);
    const [, setRevision] = useState(0);

    useEffect(() => {
        const dispose = autorun(() => {
            const identity = identityContext.getIdentity();
            /*
             * `Identity.update()` changes the name and the profile on the same object, so setting
             * it again renders nothing. Reading them here reruns this when they change, and the
             * revision renders the new values.
             */
            void identity.displayName;
            void identity.profile;
            setIdentity(identity);
            setIsAuthenticated(identity.isAuthenticated);
            setRevision(revision => revision + 1);
        });

        return () => dispose();
    }, [identityContext]);

    return {
        identity,
        isAuthenticated
    };
}
