import { errorText, mailLink, reportText } from './report'

const bodyOf = (link: string) => decodeURIComponent(link.split('&body=')[1])

describe('a report', () => {
  it('puts what the person wrote first', () => {
    expect(reportText('  It froze  ', 'Version: 1')).toBe('It froze\n\nVersion: 1')
    expect(reportText('', 'Version: 1')).toBe('Version: 1')
  })

  it('fits in a mail link, whatever was typed', () => {
    const typed = 'A & b? #1 100% ✨ '
    expect(bodyOf(mailLink('a@example.com', typed, 'Version: 1'))).toBe('A & b? #1 100% ✨\n\nVersion: 1')
    const long = mailLink('a@example.com', '✨'.repeat(3000), 'Version: 1')
    expect(long.length).toBeLessThanOrEqual(1800)
    expect(bodyOf(long)).toMatch(/^✨+ \[shortened, please add the rest here\]\n\nVersion: 1$/)
  })

  it('says what an error was and where, but not at length', () => {
    const error = new TypeError('x is not a function')
    error.stack = `TypeError: x is not a function\n${'    at draw (https://example.com/a.js:1:2)\n'.repeat(30)}`
    expect(errorText(error).split('\n')).toEqual(['TypeError: x is not a function', ...Array(4).fill('at draw (/a.js:1:2)')])
    expect(errorText('x'.repeat(999))).toHaveLength(300)
    expect(errorText(undefined)).toBe('undefined')
  })
})
