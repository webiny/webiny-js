interface CreateParams {
    id: string;
    /* Plural, for messages: "content entries". */
    label: string;
    /* The kinds that must be copied before this one. */
    after?: TenantDataKind[];
}

/* A kind of data a tenant has. The storage it's on reads it, and the storage it moves to writes it. */
export class TenantDataKind {
    private constructor(
        public readonly id: string,
        public readonly label: string,
        private readonly after: TenantDataKind[]
    ) {}

    static create(params: CreateParams): TenantDataKind {
        return new TenantDataKind(params.id, params.label, params.after ?? []);
    }

    equals(other: TenantDataKind): boolean {
        return this.id === other.id;
    }

    comesAfter(other: TenantDataKind): boolean {
        return this.after.some(kind => kind.equals(other));
    }
}
