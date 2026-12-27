/**
 * Fetches articles from Wikipedia's own service for reading apps, only when a visitor asks for one.
 *
 * Wikipedia's normal pages could be shown in a frame too, but it has announced a rule that would leave such frames
 * empty on other sites.
 */
export interface Article {
  /** Such as `en` or `fr`. */
  language: string
  title: string
}

/** Reads what OpenStreetMap says, such as `fr:Tour Eiffel`. Null if it isn't an article. */
export function readArticleName(name: string): Article | null {
  const [, language, title] = /^([a-z-]{2,12}):([^#/][^#]*)/.exec(name) ?? []
  return title?.trim() ? { language, title: title.trim() } : null
}

export const articleAddress = ({ language, title }: Article): string =>
  `https://${language}.wikipedia.org/wiki/${encodeURIComponent(title.replaceAll(' ', '_'))}`

/** Three in four places only name an article in another language, but many of those exist in English as well. */
async function inEnglish(article: Article): Promise<Article> {
  if (article.language === 'en') return article
  const question = new URLSearchParams({
    action: 'query',
    prop: 'langlinks',
    lllang: 'en',
    titles: article.title,
    redirects: '1',
    format: 'json',
    formatversion: '2',
    origin: '*',
  })
  const response = await fetch(`https://${article.language}.wikipedia.org/w/api.php?${question}`)
  const title = (await response.json()).query?.pages?.[0]?.langlinks?.[0]?.title
  return title ? { language: 'en', title } : article
}

/** The text of an article, in English if possible. */
export async function fetchArticle(asked: Article): Promise<{ article: Article; html: string }> {
  const article = await inEnglish(asked).catch(() => asked)
  const title = encodeURIComponent(article.title.replaceAll(' ', '_'))
  const response = await fetch(
    `https://${article.language}.wikipedia.org/api/rest_v1/page/mobile-html/${title}`,
  )
  if (!response.ok) throw new Error(`Wikipedia answered ${response.status}`)
  return { article, html: await response.text() }
}

/** Wikipedia's script leaves links to the app that shows the article, so keep it from noticing clicks on them. */
const LET_LINKS_WORK = `addEventListener(
  'click',
  (event) => event.target.closest('a') && event.stopImmediatePropagation(),
  true,
)`

/** Gets an article ready for the frame: links open in a new tab, without buttons for editing. Browser only. */
export function prepareArticle(html: string, { language }: Article, isDark: boolean): string {
  const page = new DOMParser().parseFromString(html, 'text/html')
  for (const base of page.querySelectorAll('base')) base.remove()
  const base = page.createElement('base')
  base.href = `https://${language}.wikipedia.org/wiki/`
  base.target = '_blank'
  const script = page.createElement('script')
  script.textContent = LET_LINKS_WORK
  page.head.prepend(base, script)

  for (const edit of page.querySelectorAll('.pcs-edit-section-link-container')) edit.remove()
  page.body.classList.toggle('pcs-theme-dark', isDark)
  return `<!doctype html>${page.documentElement.outerHTML}`
}
