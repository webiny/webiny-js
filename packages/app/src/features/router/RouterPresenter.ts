import { makeAutoObservable } from "mobx";
import { toJS } from "mobx";
import { createImplementation } from "@webiny/di";
import { Route } from "./Route.js";
import { RouterRepository } from "./abstractions.js";
import { RouterPresenter as Abstraction } from "./abstractions.js";
import { type RouteTransitionGuardConfig } from "./abstractions.js";
import { type GuardDisposer } from "./abstractions.js";

class RouterPresenterImpl implements Abstraction.Interface {
    private routerRepository: RouterRepository.Interface;

    constructor(routerRepository: RouterRepository.Interface) {
        this.routerRepository = routerRepository;

        makeAutoObservable(this);
    }

    get vm() {
        return {
            currentRoute: toJS(this.routerRepository.getMatchedRoute())
        };
    }

    bootstrap = (routes: Route[]) => {
        this.routerRepository.registerRoutes(routes);
    };

    goToRoute = (route: any, params?: any) => {
        this.routerRepository.goToRoute(route, params);
    };

    setRouteParams = (cb: any) => {
        const currentRoute = this.routerRepository.getCurrentRoute();
        if (!currentRoute) {
            return;
        }

        const matchedRoute = this.routerRepository.getMatchedRoute();
        const newParams = cb(matchedRoute?.params ?? {});
        this.goToRoute(currentRoute, newParams);
    };

    replaceRouteParams = (cb: any) => {
        const currentRoute = this.routerRepository.getCurrentRoute();
        if (!currentRoute) {
            return;
        }

        const matchedRoute = this.routerRepository.getMatchedRoute();
        const newParams = cb(matchedRoute?.params ?? {});
        this.routerRepository.replaceRoute(currentRoute, newParams);
    };

    getLink = (route: any, params?: any) => {
        return this.routerRepository.getLink(route, params);
    };

    goBack = (): void => {
        this.routerRepository.goBack();
    };

    addTransitionGuard = (config: RouteTransitionGuardConfig): GuardDisposer => {
        return this.routerRepository.addGuard(config);
    };

    isTransitionBlocked = (): boolean => {
        return this.routerRepository.isBlocked();
    };

    unblockTransition = (): void => {
        this.routerRepository.unblock();
    };

    confirmTransition = (): void => {
        this.routerRepository.confirmTransition();
    };

    cancelTransition = (): void => {
        this.routerRepository.cancelTransition();
    };

    destroy = () => {
        this.routerRepository.destroy();
    };
}

export const RouterPresenter = createImplementation({
    abstraction: Abstraction,
    implementation: RouterPresenterImpl,
    dependencies: [RouterRepository]
});
