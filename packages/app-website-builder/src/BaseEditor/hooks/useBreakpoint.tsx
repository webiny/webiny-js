import { useCallback, useMemo } from "react";
import { useDocumentEditor } from "~/DocumentEditor/index.js";
import { useSelectFromEditor } from "~/BaseEditor/hooks/useSelectFromEditor.js";
import { BASE_BREAKPOINT } from "~/constants.js";
import { useWebsiteBuilderTheme } from "~/BaseEditor/components/index.js";

export const useBreakpoint = () => {
    const { theme } = useWebsiteBuilderTheme();
    const breakpoints = theme?.breakpoints ?? [];

    /*
     * Hooks that depend on breakpoints must recompute when the names change, not only the count
     * (a theme can rename its breakpoints and keep the same number of them). The array keeps its
     * identity until the names change, so it is safe to use as a hook dependency.
     */
    const breakpointNamesKey = JSON.stringify(breakpoints.map(bp => bp.name));
    const breakpointNames = useMemo<string[]>(
        () => JSON.parse(breakpointNamesKey),
        [breakpointNamesKey]
    );

    const editor = useDocumentEditor();
    const activeBreakpoint = useSelectFromEditor<string>(state => {
        return state.breakpoint ?? breakpoints[0]?.name ?? "desktop";
    });

    const breakpoint = useMemo(() => {
        const bp = breakpoints.find(bp => bp.name === activeBreakpoint);
        return (
            bp ?? {
                name: BASE_BREAKPOINT,
                title: "Base Breakpoint",
                description: "",
                icon: "",
                minWidth: 0,
                maxWidth: 4000
            }
        );
    }, [activeBreakpoint, breakpointNames]);

    const setBreakpoint = useCallback(
        (mode: string) => {
            editor.updateEditor(state => {
                state.breakpoint = mode;
            });
        },
        [editor]
    );

    return {
        isBaseBreakpoint: breakpoint.name === BASE_BREAKPOINT,
        breakpoint,
        breakpoints,
        breakpointNames,
        setBreakpoint
    };
};
