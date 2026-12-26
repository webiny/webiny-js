import { TeamReadShortcut as Abstraction } from "./abstractions.js";

class DefaultTeamReadShortcut implements Abstraction.Interface {
    public isEnabled(): boolean {
        return true;
    }
}

export const TeamReadShortcut = Abstraction.createImplementation({
    implementation: DefaultTeamReadShortcut,
    dependencies: []
});
