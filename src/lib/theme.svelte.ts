type ThemeName = 'light' | 'dark'

/**
 * The colours of the page. The choice is saved under the same name as on the rest of ericdoo.com, so they match.
 * Without one, the page follows the computer. A short script in app.html does the same before the page is painted.
 */
class Theme {
  current = $state<ThemeName>('light')

  /** Applies the saved choice, and follows changes made elsewhere. Returns a function that stops following. */
  follow(): () => void {
    const refresh = () => this.apply(savedTheme() ?? computerTheme())
    refresh()

    const computer = matchMedia('(prefers-color-scheme: dark)')
    computer.addEventListener('change', refresh)
    addEventListener('storage', refresh) // chosen in another tab
    addEventListener('pageshow', refresh) // chosen elsewhere before coming back to this page
    return () => {
      computer.removeEventListener('change', refresh)
      removeEventListener('storage', refresh)
      removeEventListener('pageshow', refresh)
    }
  }

  toggle() {
    const next = this.current === 'dark' ? 'light' : 'dark'
    try {
      localStorage.setItem('theme', next)
    } catch {
      // Saving can be blocked, in a private window for instance. The page still changes.
    }
    this.apply(next)
  }

  private apply(name: ThemeName) {
    this.current = name
    const page = document.documentElement
    page.dataset.theme = name
    // Phones colour the bar around the page with this.
    const background = getComputedStyle(page).getPropertyValue('--ground')
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', background)
  }
}

function savedTheme(): ThemeName | null {
  try {
    const saved = localStorage.getItem('theme')
    return saved === 'light' || saved === 'dark' ? saved : null
  } catch {
    return null
  }
}

const computerTheme = (): ThemeName =>
  matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'

export const theme = new Theme()
