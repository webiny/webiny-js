import React from "react";
import { useMemo } from "react";
import { useContainer } from "@webiny/app";
import type { EntryDiff } from "~/domain/contentEntry/diff/index.js";
import type { EntryDiffSide } from "~/domain/contentEntry/diff/index.js";
import { CompareHighlightContext } from "./CompareHighlightContext.js";
import { sideAnchorKey } from "./align/alignment.js";

interface CompareHighlightProviderProps {
    diff: EntryDiff;
    side: EntryDiffSide;
    /** The values of each side, read when they are needed so they are always the latest. */
    values: (side: EntryDiffSide) => Record<string, unknown>;
    changedOnly?: boolean;
    baselineLabel?: string;
    currentLabel?: string;
    children: React.ReactNode;
}

/**
 * Marks the changed fields of the form rendered inside it, as one side of compare mode. A form
 * rendered in another DI container, like the drawer that edits a referenced entry, is a different
 * entry and stays unmarked.
 */
export const CompareHighlightProvider = ({
    diff,
    side,
    values,
    changedOnly = false,
    baselineLabel = "",
    currentLabel = "",
    children
}: CompareHighlightProviderProps) => {
    const container = useContainer();
    const value = useMemo(() => {
        return {
            diff,
            side,
            container,
            changedOnly,
            baselineLabel,
            currentLabel,
            anchorKey: (path: string) => {
                return sideAnchorKey(values(side), path, side, itemPath => {
                    return diff[side].get(itemPath) === "moved";
                });
            },
            values
        };
    }, [diff, side, container, changedOnly, baselineLabel, currentLabel, values]);

    return (
        <CompareHighlightContext.Provider value={value}>
            {children}
        </CompareHighlightContext.Provider>
    );
};
