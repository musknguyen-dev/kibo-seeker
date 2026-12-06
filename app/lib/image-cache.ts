import AsyncStorage from '@react-native-async-storage/async-storage'
import { Image } from 'expo-image'
import { Platform } from 'react-native'

const KEY = 'kibo-image-cache-build'

/**
 * expo-image keys its disk cache of bundled images by the Android resource, and resource ids shift when an
 * update adds images. After an update the app could then show the wrong picture (a stale cached one).
 * Each release build carries an id (EXPO_PUBLIC_BUILD_ID, set by the build script); when it changes, the
 * image caches are cleared once. Bundled art also uses cachePolicy="memory", so this is a second guard.
 */
export async function clearImageCacheOnUpdate() {
  if (Platform.OS === 'web') return
  const build = process.env.EXPO_PUBLIC_BUILD_ID
  if (!build) return
  try {
    const last = await AsyncStorage.getItem(KEY)
    if (last === build) return
    await Promise.all([Image.clearDiskCache(), Image.clearMemoryCache()])
    await AsyncStorage.setItem(KEY, build)
  } catch {
    // best effort: a failed clear only means an older cached picture until the next update
  }
}
