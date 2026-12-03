import type { RsbuildPlugin } from "@rsbuild/core";

export interface PluginSvgOptions {
    /**
     * Limits which SVG files become React components. Others are plain assets (a URL).
     */
    include?: RegExp;
}

export declare const pluginSvg: (options?: PluginSvgOptions) => RsbuildPlugin;
