import deepMerge from "deepmerge";
import type { Breakpoint } from "~/types/WebsiteBuilderTheme.js";
import type { WebsiteBuilderTheme } from "~/types/WebsiteBuilderTheme.js";
import type { WebsiteBuilderThemeInput } from "~/types/WebsiteBuilderTheme.js";
import { defaultBreakpoints } from "~/defaultBreakpoints.js";

export class Theme {
    static from(input: WebsiteBuilderThemeInput): WebsiteBuilderTheme {
        const { custom = {}, ...builtInOverrides } = input?.breakpoints ?? {};

        const mergedBreakpoints = deepMerge.all([
            {},
            defaultBreakpoints,
            builtInOverrides,
            custom
        ]) as WebsiteBuilderThemeInput["breakpoints"];

        const breakpoints: Breakpoint[] = [];
        Object.entries(mergedBreakpoints ?? {}).forEach(([name, breakpoint]) => {
            breakpoints.push({
                name,
                ...(breakpoint as Omit<Breakpoint, "name">)
            });
        });

        return {
            css: input.css,
            fonts: input.fonts,
            fontSizes: input.fontSizes,
            breakpoints: breakpoints.sort((a, b) => b.maxWidth - a.maxWidth),
            colors: input?.colors ?? [],
            typography: {
                ...input?.typography
            },
            allowCustomColors: input.allowCustomColors
        };
    }
}
