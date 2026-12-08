import type { CssProperties } from "@webiny/website-builder-sdk";
import type { DocumentElement } from "@webiny/website-builder-sdk";
import type { ComponentManifestInput } from "@webiny/website-builder-sdk";
import type { ComponentChangeHandler } from "@webiny/website-builder-sdk";
import type { DescendantChangeHandler } from "@webiny/website-builder-sdk";
import type { ExtractInputs } from "@webiny/website-builder-sdk";
import type { VNode } from "vue";

export type { ExtractInputs } from "@webiny/website-builder-sdk";

/**
 * Props received by every user-defined component registered via createComponent().
 */
export type ComponentProps<TInputs = unknown> = {
    inputs: TInputs;
    styles: CssProperties;
    element: DocumentElement;
    breakpoint: string;
    /** The theme's breakpoint names, widest first (`desktop`, `tablet`, `mobile`). */
    breakpoints: string[];
};

/**
 * Shorthand for components that accept children (Box, Root, GridColumn, etc.).
 * `inputs.children` is the resolved VNode produced by ElementSlot.
 */
export type ComponentPropsWithChildren<TInputs = unknown> = ComponentProps<
    TInputs & { children: VNode | null }
>;

export type ExtractInputNames<T extends (props: any) => any> = keyof ExtractInputs<
    Parameters<T>[0]
>;

export type InferManifest<T extends (props: any) => any> = ComponentManifestInput<
    ExtractInputs<Parameters<T>[0]>
>;

export type InferComponentChange<T extends (props: any) => any> = ComponentChangeHandler<
    ExtractInputs<Parameters<T>[0]>
>;

export type InferDescendantChange<T extends (props: any) => any> = DescendantChangeHandler<
    ExtractInputs<Parameters<T>[0]>
>;
