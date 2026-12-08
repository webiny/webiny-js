import type { CssProperties } from "@webiny/website-builder-sdk";
import type { DocumentElement } from "@webiny/website-builder-sdk";
import type { ComponentManifestInput } from "@webiny/website-builder-sdk";
import type { ComponentChangeHandler } from "@webiny/website-builder-sdk";
import type { DescendantChangeHandler } from "@webiny/website-builder-sdk";
import type { ExtractInputs } from "@webiny/website-builder-sdk";

export type { ExtractInputs } from "@webiny/website-builder-sdk";

export type ComponentProps<TInputs = unknown> = {
    inputs: TInputs;
    styles: CssProperties;
    element: DocumentElement;
    breakpoint: string;
    /** The theme's breakpoint names, widest first (`desktop`, `tablet`, `mobile`). */
    breakpoints: string[];
};

export type ComponentPropsWithChildren<TInputs = unknown> = ComponentProps<
    TInputs & { children: React.ReactNode }
>;

export type ExtractInputNames<T extends (props: any) => any> = keyof ExtractInputs<
    Parameters<T>[0]
>;

/**
 * Infer the full typed ComponentManifestInput from a React component.
 *
 * @example
 * ```ts
 * import type { InferManifest } from "@webiny/website-builder-nextjs";
 * import type { Funnel } from "./Funnel.js";
 *
 * type FunnelManifest = InferManifest<typeof Funnel>;
 *
 * // Use indexed access for callback types:
 * const handler: FunnelManifest["onDescendantChange"] = ctx => {
 *     ctx.inputs.registry; // fully typed
 * };
 * ```
 */
export type InferManifest<T extends (props: any) => any> = ComponentManifestInput<
    ExtractInputs<Parameters<T>[0]>
>;

/**
 * Extract a single typed onChange handler from a component.
 *
 * @example
 * ```ts
 * const handler: InferComponentChange<typeof Funnel> = ctx => { ... };
 * ```
 */
export type InferComponentChange<T extends (props: any) => any> = ComponentChangeHandler<
    ExtractInputs<Parameters<T>[0]>
>;

/**
 * Extract a single typed onDescendantChange handler from a component.
 *
 * @example
 * ```ts
 * const handler: InferDescendantChange<typeof Funnel> = ctx => { ... };
 * ```
 */
export type InferDescendantChange<T extends (props: any) => any> = DescendantChangeHandler<
    ExtractInputs<Parameters<T>[0]>
>;
