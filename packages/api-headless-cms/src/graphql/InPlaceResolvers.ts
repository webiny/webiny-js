import type { ResolverAttachment } from "@webiny/api-graphql";
import type { Resolvers } from "@webiny/api-graphql/types.js";
import { webinyScalars } from "./scalars/webinyScalars.js";

/*
 * Adding resolvers to a schema in place, which is faster than building a new schema, but changes how scalars behave:
 * - an extension's own scalar can skip its parseValue for inline values,
 * - default values go through the scalar's serialize first: an invalid `Number` default would reach the resolver as null.
 */
export class InPlaceResolvers {
    private static readonly SCALAR_METHODS = ["serialize", "parseValue", "parseLiteral"];

    private constructor(
        private readonly attachment: ResolverAttachment,
        private readonly resolvers: Resolvers<any>
    ) {}

    static for(attachment: ResolverAttachment, resolvers: Resolvers<any>): InPlaceResolvers {
        return new InPlaceResolvers(attachment, resolvers);
    }

    isSafe(): boolean {
        return !this.hasCustomScalar() && !this.attachment.hasScalarDefault();
    }

    private hasCustomScalar(): boolean {
        return Object.entries(this.resolvers).some(([typeName, resolver]) => {
            if (!resolver || typeof resolver !== "object") {
                return false;
            }
            if (resolver === webinyScalars[typeName]) {
                return false;
            }
            return InPlaceResolvers.SCALAR_METHODS.some(method => {
                return method in resolver || `__${method}` in resolver;
            });
        });
    }
}
