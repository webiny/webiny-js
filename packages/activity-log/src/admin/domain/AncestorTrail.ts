/**
 * The fields containing a change, as one line.
 *
 * Four levels of nesting is ordinary (a price inside a region inside a variant inside a product),
 * and the outermost and innermost names carry nearly all of where a change was. So past two levels
 * the middle is elided, the whole trail stays available for a tooltip, and the depth is stated so
 * the elision never hides how far down the change was.
 */
export class AncestorTrail {
    private static readonly SEPARATOR = " › ";

    private constructor(readonly ancestors: readonly string[]) {}

    static of(ancestors: readonly string[]): AncestorTrail {
        return new AncestorTrail(ancestors);
    }

    /** Empty for a field at the root. */
    elided(): string {
        const ancestors = this.ancestors;

        if (ancestors.length <= 2) {
            return ancestors.join(AncestorTrail.SEPARATOR);
        }

        const first = ancestors[0];
        const last = ancestors[ancestors.length - 1];
        return `${first} › … › ${last}`;
    }

    full(): string {
        return this.ancestors.join(AncestorTrail.SEPARATOR);
    }

    /** "4 levels", only where `elided()` hides a level. */
    depth(): string {
        if (this.ancestors.length <= 2) {
            return "";
        }

        return `${this.ancestors.length} levels`;
    }

    /** A key equal for two trails naming the same containers. */
    key(): string {
        return this.ancestors.join("\u0001");
    }
}
