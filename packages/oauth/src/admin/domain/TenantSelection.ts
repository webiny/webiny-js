import type { ConsentTenantDto } from "./types.js";

/**
 * The tenants ticked on a consent screen, out of those it offers: the ones the grant will cover.
 * Always in the order the screen lists them, and only ever tenants it offers.
 */
export class TenantSelection {
    private constructor(
        private readonly choices: readonly ConsentTenantDto[],
        private readonly selected: readonly ConsentTenantDto[]
    ) {}

    /** The tenants of `choices` whose ids are in `ids`. */
    static of(choices: readonly ConsentTenantDto[], ids: readonly string[]): TenantSelection {
        const selected = choices.filter(tenant => ids.includes(tenant.id));
        return new TenantSelection(choices, selected);
    }

    /** The same choices, with `ids` ticked instead. */
    with(ids: readonly string[]): TenantSelection {
        return TenantSelection.of(this.choices, ids);
    }

    isEmpty(): boolean {
        return this.selected.length === 0;
    }

    ids(): string[] {
        return this.selected.map(tenant => tenant.id);
    }

    /** The ticked tenants' names as a sentence lists them: "Root", "Root and Acme", "Root, Acme and Beta". */
    describeNames(): string {
        const names = this.selected.map(tenant => tenant.name);
        if (names.length <= 1) {
            return names.join("");
        }
        const last = names[names.length - 1];
        const rest = names.slice(0, -1);
        return `${rest.join(", ")} and ${last}`;
    }
}
