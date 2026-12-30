import { mergeResolvers } from "@graphql-tools/merge";
import type { Resolvers } from "~/types.js";

type PlainObject = Record<string, unknown>;

/*
 * The resolvers of one schema, in several maps. Merging them gives the same result as mergeResolvers from
 * graphql-tools, in one pass. That one copies all the earlier resolvers again for every map it adds. Whatever isn't a
 * plain map of functions still goes through it.
 */
export class ResolverMaps {
    // The library skips these keys, so an object that has one goes through the library.
    private static readonly SKIPPED_KEYS = ["__proto__", "constructor", "prototype"];

    private constructor(private readonly maps: Resolvers<any>[]) {}

    static from(maps: Resolvers<any>[]): ResolverMaps {
        return new ResolverMaps(maps);
    }

    merge(): Resolvers<any> {
        return (this.mergeInOnePass() as Resolvers<any> | null) ?? mergeResolvers(this.maps);
    }

    // Returns null when it finds something only the library can merge.
    private mergeInOnePass(): PlainObject | null {
        const merged: PlainObject = {};
        // The types that already have an object of their own, so nothing is added to the resolvers we were given.
        const copies = new Map<string, PlainObject>();

        for (const map of this.maps) {
            if (!ResolverMaps.isPlainObject(map)) {
                return null;
            }

            for (const [typeName, incoming] of Object.entries(map)) {
                if (!Object.hasOwn(merged, typeName)) {
                    merged[typeName] = incoming;
                    continue;
                }

                const existing = merged[typeName];
                if (
                    !ResolverMaps.isPlainObject(existing) ||
                    !ResolverMaps.isPlainObject(incoming)
                ) {
                    return null;
                }

                const fields = copies.get(typeName) ?? { ...existing };
                copies.set(typeName, fields);
                merged[typeName] = fields;

                for (const [fieldName, resolver] of Object.entries(incoming)) {
                    const replaced = fields[fieldName];
                    // The last function wins. Anything else defined twice is merged by the library.
                    if (replaced !== undefined && typeof replaced !== "function") {
                        return null;
                    }
                    if (replaced !== undefined && typeof resolver !== "function") {
                        return null;
                    }
                    fields[fieldName] = resolver;
                }
            }
        }

        return merged;
    }

    private static isPlainObject(value: unknown): value is PlainObject {
        return (
            typeof value === "object" &&
            value !== null &&
            Object.getPrototypeOf(value) === Object.prototype &&
            Object.getOwnPropertySymbols(value).length === 0 &&
            !ResolverMaps.SKIPPED_KEYS.some(key => Object.hasOwn(value, key))
        );
    }
}
