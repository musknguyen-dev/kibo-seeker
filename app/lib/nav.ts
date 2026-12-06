import { router } from 'expo-router'

/** Back that never errors: if there is no previous screen (deep link, page reload on web), go Home. */
export function goBack() {
  if (router.canGoBack()) router.back()
  else router.replace('/(tabs)')
}
