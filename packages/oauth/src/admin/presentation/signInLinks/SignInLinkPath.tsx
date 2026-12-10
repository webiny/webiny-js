import { useMemo } from "react";
import { useFeature } from "@webiny/app";
import { SignInLinkPathsFeature } from "~/admin/features/signInLinks/feature.js";

interface SignInLinkPathProps {
    // The page's path: exactly this, or, ending with `/`, every path under it.
    path: string;
    // What the sign-in screen says while the person signs in to reach the page.
    title: string;
    description: string;
}

/**
 * Makes Admin keep a page through the sign-in, like OAuth's consent screen: someone sent to it while
 * signed out signs in and lands back on it. Mount it outside `AdminConfig`, so it is there before
 * the sign-in. Needs OAuth's Admin extension.
 */
export const SignInLinkPath = ({ path, title, description }: SignInLinkPathProps) => {
    const { registry } = useFeature(SignInLinkPathsFeature);

    // Added while rendering, before the keeper's effect reads the list.
    useMemo(() => {
        registry.add({ path, notice: { title, description } });
    }, [registry, path, title, description]);

    return null;
};
