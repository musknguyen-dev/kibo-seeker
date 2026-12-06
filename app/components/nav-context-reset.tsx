import type { PropsWithChildren } from 'react'
import { NavigationStateContext } from 'expo-router/build/react-navigation/core/NavigationStateContext'

/**
 * Wrap every native R3F <Canvas> in this.
 *
 * On the new architecture both React Native's Fabric renderer and the R3F reconciler are "secondary" renderers,
 * so they share one context-value slot. A Canvas bridges every context above it into the 3D tree, including
 * expo-router's NavigationStateContext; when the 3D root renders interleaved with the app root (cold start,
 * Suspense retries), expo-router can read the bridged value and throw "nested a 'NavigationContainer'".
 * Giving the Canvas the context's default value makes any such leak harmless. The 3D scene never navigates.
 */
const DEFAULT_NAV_STATE = (NavigationStateContext as unknown as { _currentValue2: unknown })._currentValue2

export function NavContextReset({ children }: PropsWithChildren) {
  return <NavigationStateContext.Provider value={DEFAULT_NAV_STATE as never}>{children}</NavigationStateContext.Provider>
}
