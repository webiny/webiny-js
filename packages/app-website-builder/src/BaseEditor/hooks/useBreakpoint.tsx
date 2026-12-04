import { useCallback, useMemo } from "react";
import { useDocumentEditor } from "~/DocumentEditor/index.js";
import { useSelectFromEditor } from "~/BaseEditor/hooks/useSelectFromEditor.js";
import { BASE_BREAKPOINT } from "~/constants.js";
import { useWebsiteBuilderTheme } from "~/BaseEditor/components/index.js";
import type { Breakpoint } from "@webiny/website-builder-sdk";

export const useBreakpoint = () => {
    const { theme } = useWebsiteBuilderTheme();
    const themeBreakpoints = theme?.breakpoints ?? [];

    /*
     * Every `preview.theme` message from the preview brings a new theme object, even when nothing
     * in it changed. Both arrays below keep their identity until the breakpoint data changes (a theme
     * can rename breakpoints or change their widths and keep the same number of them), so they
     * are safe to use as hook dependencies.
     */
    const breakpointsKey = JSON.stringify(themeBreakpoints);
    const breakpoints = useMemo<Breakpoint[]>(() => JSON.parse(breakpointsKey), [breakpointsKey]);
    const breakpointNames = useMemo(() => breakpoints.map(bp => bp.name), [breakpoints]);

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
    }, [activeBreakpoint, breakpoints]);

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
