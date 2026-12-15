import React from "react";
import { useMemo } from "react";
import { useContainer } from "@webiny/app";
import { useFeature } from "@webiny/app";
import type { EntryDiff } from "~/domain/contentEntry/diff/index.js";
import type { EntryDiffSide } from "~/domain/contentEntry/diff/index.js";
import { CompareHighlightContext } from "./CompareHighlightContext.js";
import { CompareModeFeature } from "./feature.js";
import { anchorKey } from "./align/alignment.js";

interface CompareHighlightProviderProps {
    diff: EntryDiff;
    side: EntryDiffSide;
    /** The values of each side, read when they are needed so they are always the latest. */
    values: (side: EntryDiffSide) => Record<string, unknown>;
    activePath?: string | null;
    changedOnly?: boolean;
    baselineLabel?: string;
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
    activePath = null,
    changedOnly = false,
    baselineLabel = "",
    children
}: CompareHighlightProviderProps) => {
    const container = useContainer();
    const { presenter } = useFeature(CompareModeFeature);
    const value = useMemo(() => {
        const isViewedAt = (path: string) => {
            return diff.changes.some(change => {
                const at = side === "baseline" ? change.baselinePath : change.currentPath;
                return at === path && presenter.isViewed(change);
            });
        };
        return {
            diff,
            side,
            container,
            activePath,
            changedOnly,
            baselineLabel,
            isViewedAt,
            anchorKey: (path: string) => anchorKey(values(side), path),
            values
        };
    }, [diff, side, container, activePath, changedOnly, baselineLabel, values, presenter]);

    return (
        <CompareHighlightContext.Provider value={value}>
            {children}
        </CompareHighlightContext.Provider>
    );
};
