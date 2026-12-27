import { visitIn } from './visits'

const PERSON = {
  'sec-fetch-mode': 'navigate',
  'sec-fetch-dest': 'document',
  'sec-fetch-site': 'none',
  'user-agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605.1.15 Version/19.0 Safari/604.1',
}
// A plain object, because some of these headers can't be set on a Request in Node.
const ask = (path: string, headers: Record<string, string> = {}, method = 'GET') =>
  visitIn({ method, url: `https://dailyspellslots.com${path}`, headers: new Headers({ ...PERSON, ...headers }) } as Request)

describe('counting visits', () => {
  it('counts a page and the site that led there', () => {
    expect(ask('/')).toEqual({ page: '/', source: 'direct' })
    expect(ask('/features', { 'sec-fetch-site': 'cross-site', referer: 'https://www.reddit.com/r/adhd/?q=private' })).toEqual({ page: '/features', source: 'reddit.com' })
    expect(ask('/features?secret=1')).toEqual({ page: '/features', source: 'direct' })
  })

  it('tells a link on our own pages from an arrival', () => {
    expect(ask('/features', { 'sec-fetch-site': 'same-origin' })?.source).toBe('inside')
    expect(ask('/', { referer: 'https://dailyspellslots.com/' })?.source).toBe('direct')
  })

  it('counts the app only when the website led to it', () => {
    expect(ask('/app/', { 'sec-fetch-site': 'same-origin' })).toEqual({ page: '/app/', source: 'inside' })
    expect(ask('/app/')).toBeNull()
  })

  it('leaves out robots, files, page previews and the owner', () => {
    expect(ask('/', { 'user-agent': 'Googlebot/2.1' })).toBeNull()
    expect(ask('/', { 'sec-fetch-mode': 'no-cors' })).toBeNull()
    expect(ask('/', { 'sec-purpose': 'prefetch' })).toBeNull()
    expect(ask('/', { cookie: 'a=b; not-counted=1' })).toBeNull()
    expect(ask('/', {}, 'HEAD')).toBeNull()
    expect(ask('/no/such/page')).toBeNull()
  })

  it('never keeps an odd source', () => {
    for (const referer of ['nonsense', 'android-app://com.example/', 'http://localhost/', `https://${'a'.repeat(90)}.com/`, 'https://<b>.com/'])
      expect(ask('/', { referer })?.source).toBe('direct')
  })
})
