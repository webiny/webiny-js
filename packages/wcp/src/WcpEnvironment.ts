export interface WcpEnvironmentDto {
    id: string;
}

// WCP environment IDs are `<slug>#<unique id>`, and only the production environment has the `production` slug.
export class WcpEnvironment {
    static readonly PRODUCTION_SLUG = "production";

    private constructor(readonly id: string) {}

    static fromId(id: string | null | undefined): WcpEnvironment | null {
        if (typeof id !== "string" || id.trim() === "") {
            return null;
        }
        return new WcpEnvironment(id);
    }

    static fromDto(value: unknown): WcpEnvironment | null {
        if (typeof value !== "object" || value === null || !("id" in value)) {
            return null;
        }
        if (typeof value.id !== "string") {
            return null;
        }
        return WcpEnvironment.fromId(value.id);
    }

    get slug(): string {
        return this.id.split("#")[0];
    }

    isProduction(): boolean {
        return this.slug === WcpEnvironment.PRODUCTION_SLUG;
    }

    toDto(): WcpEnvironmentDto {
        return { id: this.id };
    }
}
