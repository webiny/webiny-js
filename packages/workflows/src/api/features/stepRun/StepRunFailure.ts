export class StepRunFailure extends Error {
    public constructor(public readonly reason: string) {
        super(reason);
        this.name = "StepRunFailure";
    }
}
