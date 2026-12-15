/** Thrown from `onDrop` so the `Tree` drops its own order (`admin-ui/src/Tree/useTree.ts`). */
export class TreeDropRejected extends Error {
    constructor() {
        super("The tree drop was not applied.");
        this.name = "TreeDropRejected";
    }
}
