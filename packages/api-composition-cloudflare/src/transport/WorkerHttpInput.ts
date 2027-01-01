export class WorkerHttpInput {
    private constructor(
        public readonly request: Request,
        public readonly headers: Record<string, string>
    ) {}

    static from(request: Request): WorkerHttpInput {
        const headers = Object.fromEntries(request.headers);
        return new WorkerHttpInput(request, headers);
    }
}
