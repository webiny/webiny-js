import type { CmsModel } from "~/types/index.js";

type ApiNames = Pick<CmsModel, "singularApiName" | "pluralApiName">;

const FIELDS = ["singularApiName", "pluralApiName"] as const;

/*
 * The names a model has in the GraphQL schema. No two models of a tenant can share one, not even when it's
 * the singular name of one and the plural name of the other.
 */
export class ModelApiNames {
    private constructor(private readonly names: ApiNames) {}

    static from({ singularApiName, pluralApiName }: ApiNames): ModelApiNames {
        return new ModelApiNames({ singularApiName, pluralApiName });
    }

    /* Without empty ones: models from before API names can have none. */
    toList(): string[] {
        return FIELDS.map(field => this.names[field]).filter(Boolean);
    }

    includes(name: string): boolean {
        return this.findField(name) !== null;
    }

    /* The field that has this name. An empty name is in none. */
    findField(name: string): keyof ApiNames | null {
        return FIELDS.find(field => Boolean(name) && this.names[field] === name) ?? null;
    }

    /* The fields with a name that one of the others has. */
    listTaken(others: ModelApiNames[]): (keyof ApiNames)[] {
        return FIELDS.filter(field => others.some(other => other.includes(this.names[field])));
    }
}
