import React from "react";
import { useMemo } from "react";
import { useContainer } from "@webiny/app";
import type { EntryDiff } from "~/domain/contentEntry/diff/index.js";
import type { EntryDiffSide } from "~/domain/contentEntry/diff/index.js";
import { CompareHighlightContext } from "./CompareHighlightContext.js";

interface CompareHighlightProviderProps {
    /** `null` while compare mode is off: nothing is marked. */
    diff: EntryDiff | null;
    side: EntryDiffSide;
    activePath?: string | null;
    changedOnly?: boolean;
    baselineLabel?: string;
    children: React.ReactNode;
}

/**
 * Marks the changed fields of the form rendered inside it. A form rendered in another DI
 * container, like the drawer that edits a referenced entry, is a different entry and stays
 * unmarked.
 */
export const CompareHighlightProvider = ({
    diff,
    side,
    activePath = null,
    changedOnly = false,
    baselineLabel = "",
    children
}: CompareHighlightProviderProps) => {
    const container = useContainer();
    const value = useMemo(() => {
        if (!diff || !diff.hasChanges) {
            return null;
        }
        return { diff, side, container, activePath, changedOnly, baselineLabel };
    }, [diff, side, container, activePath, changedOnly, baselineLabel]);

    return (
        <CompareHighlightContext.Provider value={value}>
            {children}
        </CompareHighlightContext.Provider>
    );
};
