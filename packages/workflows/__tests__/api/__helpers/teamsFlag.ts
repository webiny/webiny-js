import type { Container } from "@webiny/feature/api";
import { FeatureFlags } from "@webiny/api-core/features/featureFlags/abstractions.js";
import { TEAMS_FEATURE_FLAG } from "~/api/constants.js";

export type TeamsFlagValue = boolean | (() => boolean);

export const setTeamsFlag = (container: Container, enabled: TeamsFlagValue): void => {
    class TeamsFlagFeatureFlags implements FeatureFlags.Interface {
        constructor(private decoratee: FeatureFlags.Interface) {}

        get(): ReturnType<FeatureFlags.Interface["get"]> {
            const flags = this.decoratee.get();
            const isEnabled = flags.isEnabled.bind(flags);
            flags.isEnabled = name => {
                if (name === TEAMS_FEATURE_FLAG) {
                    return typeof enabled === "function" ? enabled() : enabled;
                }
                return isEnabled(name);
            };
            return flags;
        }
    }

    container.registerDecorator(
        FeatureFlags.createDecorator({ decorator: TeamsFlagFeatureFlags, dependencies: [] })
    );
};
