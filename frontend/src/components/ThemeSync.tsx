import { useEffect } from 'react'

import { useThemeStore } from '../stores/themeStore'

/** Applies persisted theme to <html> before paint on subsequent loads (see index.html). */
export function ThemeSync() {
  const theme = useThemeStore((s) => s.theme)

  useEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])

  return null
}
