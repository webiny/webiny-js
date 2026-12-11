/**
 * Which positions of a sequence kept their relative order: the longest strictly increasing
 * subsequence of `values`, as the positions it occupies.
 *
 * This is what stops one insertion from cascading. Adding a block shifts the index of every block
 * after it, and without this every one of them would read as moved. The longest run that kept its
 * order did not move, which leaves only the displaced items to report.
 *
 * Patience sorting, O(n log n).
 */
export class KeptOrder {
    private constructor(private readonly positions: Set<number>) {}

    static of(values: number[]): KeptOrder {
        if (values.length === 0) {
            return new KeptOrder(new Set());
        }

        // `tails[k]` is the position of the smallest tail of an increasing run of length k + 1.
        const tails: number[] = [];
        const previous: number[] = new Array(values.length).fill(-1);

        for (let position = 0; position < values.length; position++) {
            const value = values[position]!;
            let low = 0;
            let high = tails.length;

            while (low < high) {
                const middle = (low + high) >> 1;
                if (values[tails[middle]!]! < value) {
                    low = middle + 1;
                } else {
                    high = middle;
                }
            }

            if (low > 0) {
                previous[position] = tails[low - 1]!;
            }

            tails[low] = position;
        }

        const positions = new Set<number>();
        let cursor = tails[tails.length - 1]!;

        while (cursor !== -1) {
            positions.add(cursor);
            cursor = previous[cursor]!;
        }

        return new KeptOrder(positions);
    }

    has(position: number): boolean {
        return this.positions.has(position);
    }

    get size(): number {
        return this.positions.size;
    }

    /** The kept positions, ascending. */
    toArray(): number[] {
        return [...this.positions].sort((a, b) => a - b);
    }
}
