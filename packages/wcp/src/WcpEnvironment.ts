export interface WcpEnvironmentDto {
    id: string;
    isProduction: boolean;
}

/*
 * The WCP environment whose API key the project runs with. WCP gives every environment an ID of the
 * form `<slug>#<unique id>`, and every project has one environment with the `production` slug.
 * Any other environment is a dev or personal one and isn't meant for a live project.
 */
export class WcpEnvironment {
    static readonly PRODUCTION_SLUG = "production";

    private constructor(readonly id: string) {}

    // `null` when there is no ID, for example a standalone deploy that only has the API key.
    static fromId(id: string | null | undefined): WcpEnvironment | null {
        if (typeof id !== "string" || id.trim() === "") {
            return null;
        }
        return new WcpEnvironment(id);
    }

    // `null` when the value isn't an environment DTO.
    static fromDto(value: unknown): WcpEnvironment | null {
        if (typeof value !== "object" || value === null || !("id" in value)) {
            return null;
        }
        return WcpEnvironment.fromId(typeof value.id === "string" ? value.id : null);
    }

    get slug(): string {
        return this.id.split("#")[0];
    }

    isProduction(): boolean {
        return this.slug === WcpEnvironment.PRODUCTION_SLUG;
    }

    toDto(): WcpEnvironmentDto {
        return { id: this.id, isProduction: this.isProduction() };
    }
}
