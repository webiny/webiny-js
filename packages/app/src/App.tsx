import React, { createContext } from "react";
import { Fragment } from "react";
import { useCallback } from "react";
import { useContext } from "react";
import { useEffect } from "react";
import { useMemo } from "react";
import { useState } from "react";
import { compose } from "@webiny/react-composition";
import { CompositionProvider } from "@webiny/react-composition";
import { Decorator } from "@webiny/react-composition";
import { DecoratorsCollection } from "@webiny/react-composition";
import { GenericComponent } from "@webiny/react-composition";
import { PluginsProvider } from "./core/Plugins.js";
import { RouterWithConfig } from "./config/RouterConfig.js";
import { useRouterConfig } from "./config/RouterConfig.js";
import { AppContainer } from "./AppContainer.js";
import { RouteContent } from "~/presentation/router/components/RouteContent.js";
import { useRouter } from "~/router.js";

interface State {
    plugins: React.JSX.Element[];
    providers: Decorator<GenericComponent<ProviderProps>>[];
}

interface AppContext extends State {
    addProvider(hoc: Decorator<GenericComponent<ProviderProps>>): void;
    addPlugin(plugin: React.ReactNode): void;
}

const AppContext = createContext<AppContext | undefined>(undefined);

AppContext.displayName = "AppContext";

export const useApp = () => {
    const appContext = useContext(AppContext);
    if (!appContext) {
        throw Error(
            `AppContext provider was not found. Are you using the "useApp()" hook in the right place?`
        );
    }
    return appContext;
};

export interface AppProps {
    routes?: Array<any>;
    plugins?: any[];
    providers?: Array<Decorator<GenericComponent<ProviderProps>>>;
    decorators?: DecoratorsCollection;
    children?: React.ReactNode | React.ReactNode[];
}

interface ProviderProps {
    children: React.ReactNode;
}

type ComponentWithChildren = React.ComponentType<{ children?: React.ReactNode }>;

export const AppBase = React.memo(
    ({ routes = [], plugins = [], providers = [], children }: AppProps) => {
        const [state, setState] = useState<State>({
            plugins,
            providers
        });

        const addProvider = useCallback((component: Decorator<any>) => {
            setState(state => {
                if (state.providers.findIndex(m => m === component) > -1) {
                    return state;
                }

                return {
                    ...state,
                    providers: [...state.providers, component]
                };
            });
        }, []);

        const addPlugin = useCallback((element: React.JSX.Element) => {
            setState(state => {
                return {
                    ...state,
                    plugins: [...state.plugins, element]
                };
            });
        }, []);

        const appContext = useMemo(
            () => ({
                ...state,
                addProvider,
                addPlugin
            }),
            [state]
        );

        const AppRouter = useMemo(() => {
            return function AppRouter() {
                const router = useRouter();
                const routerConfig = useRouterConfig();
                const routesFromConfig = routerConfig.routes;
                const combinedRoutes = [...routes, ...routesFromConfig];

                /*
                 * Keyed by each route's name and path, not the count: switching users can remove one
                 * route and add another, and an override can keep a name under a different path. The
                 * router has to see both. Elements and callbacks are left out of the key because they
                 * get a new identity on every render.
                 */
                const routeKeys = combinedRoutes.map(item => [item.route.name, item.route.path]);
                const routesKey = JSON.stringify(routeKeys);

                useEffect(() => {
                    router.setRoutes(combinedRoutes);
                }, [routesKey]);

                return null;
            };
        }, []);

        const Providers = useMemo(() => {
            return React.memo(
                compose(...(state.providers || []))(({ children }: ProviderProps) => {
                    return <>{children}</>;
                })
            );
        }, [state.providers.length]) as ComponentWithChildren;

        Providers.displayName = "Providers";

        return (
            <AppContext.Provider value={appContext}>
                {children}
                <AppContainer>
                    <Providers>
                        <PluginsProvider>
                            {state.plugins.map((plugin, index) => (
                                <Fragment key={index}>{plugin}</Fragment>
                            ))}
                        </PluginsProvider>
                        <RouterWithConfig>
                            <AppRouter />
                            <RouteContent />
                        </RouterWithConfig>
                    </Providers>
                </AppContainer>
            </AppContext.Provider>
        );
    }
);

AppBase.displayName = "AppBase";

export const App = ({ decorators, ...props }: AppProps) => {
    return (
        <CompositionProvider decorators={decorators}>
            <AppBase decorators={decorators} {...props} />
        </CompositionProvider>
    );
};
