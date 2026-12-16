import { type z } from "zod";
import { type ExtensionMetaProps, type ExtensionParamsSchemaDefinition } from "../types.js";

type Props = Record<string, unknown>;
type Payload = z.core.ParsePayload;

/**
 * What an extension's `render` receives for the props its component was given (typed by
 * `ExtensionRenderProps`).
 *
 * A static schema is parsed, synchronously when it can be. A schema with an async check can't be:
 * its parse finishes later, and the component waits for it through `<Await>`. A schema function is
 * not parsed, as there is no project to build it with while rendering.
 *
 * Nothing here throws on bad params. `render` gets the props as written, and validation, which runs
 * after rendering, reports them the same way whatever `render` got.
 */
export class ExtensionRenderPropsModel {
    // `satisfies` fails the build when `ExtensionMetaProps` gains a prop that isn't listed here.
    private static readonly META_KEYS = Object.keys({
        name: true,
        remove: true,
        before: true,
        after: true
    } satisfies Record<keyof ExtensionMetaProps, true>) as (keyof ExtensionMetaProps)[];

    private constructor(
        private readonly props: Props,
        private readonly parsed: Props | Promise<Props>
    ) {}

    static from(
        paramsSchema: ExtensionParamsSchemaDefinition | undefined,
        params: Props,
        props: Props
    ): ExtensionRenderPropsModel {
        if (!paramsSchema || typeof paramsSchema === "function") {
            return new ExtensionRenderPropsModel(props, props);
        }

        /*
         * One run in async mode: zod returns the result synchronously when no check is async, and a
         * promise when one is (or a transform is: the classic API's `.transform()` returns a promise
         * only when its function does, unlike `zod/mini`'s, which always does). Parsing sync first and then async (as `safeParse` followed by
         * `safeParseAsync` would) runs an async check twice and leaves the first run's promise with
         * no handler, so a check that rejects becomes an unhandled rejection.
         */
        let payload: Payload | Promise<Payload>;
        try {
            payload = paramsSchema._zod.run({ value: params, issues: [] }, { async: true });
        } catch {
            // A refinement threw. Validation runs the schema again and reports the error.
            return new ExtensionRenderPropsModel(props, props);
        }

        if (payload instanceof Promise) {
            const parsed = payload.then(
                result => ExtensionRenderPropsModel.toRenderProps(result, props),
                () => props
            );
            return new ExtensionRenderPropsModel(props, parsed);
        }

        return new ExtensionRenderPropsModel(
            props,
            ExtensionRenderPropsModel.toRenderProps(payload, props)
        );
    }

    /** Whether these render props were made from the same props, value for value. */
    isFor(props: Props): boolean {
        return ExtensionRenderPropsModel.equals(this.props, props);
    }

    /** Whether the parse is done, so `toProps` can be called. */
    isReady(): boolean {
        return !(this.parsed instanceof Promise);
    }

    toProps(): Props {
        if (this.parsed instanceof Promise) {
            throw new Error("The render props are parsed asynchronously. Use `resolve()`.");
        }

        return this.parsed;
    }

    /** Settles with the render props. Never rejects. */
    resolve(): Promise<Props> {
        return Promise.resolve(this.parsed);
    }

    /*
     * Plain objects and arrays compare by value, so props written inline (`items={[...]}`) are the
     * same props on each render. Anything else compares by identity.
     */
    private static equals(a: unknown, b: unknown): boolean {
        if (Object.is(a, b)) {
            return true;
        }

        if (Array.isArray(a) && Array.isArray(b)) {
            return (
                a.length === b.length &&
                a.every((item, index) => ExtensionRenderPropsModel.equals(item, b[index]))
            );
        }

        if (
            ExtensionRenderPropsModel.isPlainObject(a) &&
            ExtensionRenderPropsModel.isPlainObject(b)
        ) {
            const keys = Object.keys(a);
            return (
                keys.length === Object.keys(b).length &&
                keys.every(key => key in b && ExtensionRenderPropsModel.equals(a[key], b[key]))
            );
        }

        return false;
    }

    private static isPlainObject(value: unknown): value is Props {
        if (typeof value !== "object" || value === null) {
            return false;
        }
        const prototype = Object.getPrototypeOf(value);
        return prototype === Object.prototype || prototype === null;
    }

    /*
     * The parsed params, with the meta props (`name`, `remove`, ...) the component was given put
     * back: parsing strips them, as they are not params. A schema that doesn't parse to an object
     * has nothing to put them on, and invalid params are passed on as written; in both cases `render`
     * gets the props as written.
     */
    private static toRenderProps(payload: Payload, props: Props): Props {
        const parsed = payload.value;
        if (payload.issues.length > 0 || !ExtensionRenderPropsModel.isObject(parsed)) {
            return props;
        }

        const result: Props = { ...parsed };
        for (const key of ExtensionRenderPropsModel.META_KEYS) {
            if (key in props) {
                result[key] = props[key];
            }
        }
        return result;
    }

    private static isObject(value: unknown): value is Props {
        return typeof value === "object" && value !== null && !Array.isArray(value);
    }
}
