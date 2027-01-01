// Stands in for the `cloudflare:workers` module (see vitest.config.ts).
export abstract class DurableObject {
    protected constructor(
        protected readonly ctx: unknown,
        protected readonly env: unknown
    ) {}
}
