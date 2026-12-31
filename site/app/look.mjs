// look.mjs: a look for what should not go along, in a text. The page uses it before it sends, and the reader before it reads. It is a help, and no wall: it finds some
// things and not all, and never a name. Nothing here sends, keeps or prints anything. The first list is from cl-1.security.semgrep, 30 December 2026. Apache 2.0.
//   look(text) -> [{ at, end, what, key }], in order, never two over each other. key: true for what looks like a key, a token or a password: that stops the button.
// Every pattern has a limit on each of its repeats, so a long text can not make it slow.
const KEY = true, luhn = s => { let sum = 0, two = false; for (const c of s.replace(/\D/g, '').split('').reverse()) { let n = +c; if (two && (n *= 2) > 9) n -= 9; sum += n; two = !two } return sum % 10 === 0 }
const digits = s => s.replace(/\D/g, '').length
export const PATTERNS = [
    ['a private key', KEY, /-----BEGIN [A-Z0-9 ]{0,40}PRIVATE KEY(?: BLOCK)?-----[\s\S]{0,12000}?(?:-----END [A-Z0-9 ]{0,40}PRIVATE KEY(?: BLOCK)?-----|$)/g],
    ['a private key', KEY, /\bb3BlbnNzaC1rZXkt[A-Za-z0-9+/=\s]{20,8000}/g],
    ['a key of Amazon', KEY, /\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/g],
    ['a token of GitHub', KEY, /\b(?:gh[pousr]_[A-Za-z0-9]{20,255}|github_pat_[A-Za-z0-9_]{20,255})/g],
    ['a token of Slack', KEY, /\bxox[abeoprs]-[A-Za-z0-9-]{10,250}/g],
    ['a key of Google', KEY, /\bAIza[A-Za-z0-9_-]{35}/g],
    ['a key', KEY, /\b(?:sk|pk|rk)[-_][A-Za-z0-9_-]{16,250}/g],
    ['a key of sgit', KEY, /\bsgit_(?:private|vk1|rk1)[A-Za-z0-9_:.-]{8,300}/g],
    ['a signed token', KEY, /\beyJ[A-Za-z0-9_-]{8,4000}\.eyJ[A-Za-z0-9_-]{8,8000}(?:\.[A-Za-z0-9_-]{0,4000})?/g],
    ['a link with a key in it', KEY, /\bhttps?:\/\/[^\s<>"']{1,1000}(?:[?&](?:[a-z_-]{0,30}(?:token|key|sig|signature|secret|password|auth|code))=[^\s<>"'&]{6,2000}|#[^\s<>"']{20,2000})/gi],
    ['a password or a key', KEY, /\b(?:password|passwd|passphrase|passcode|secret|api[ _-]?key|access[ _-]?key|token)\b["']?\s{0,3}(?::|=|\bis\b)\s{0,3}["']?[^\s"',;]{6,300}/gi],
    ['long letters beside the word key', KEY, /\b(?:key|token|secret|password)\b[^\n]{0,40}?\b(?:[0-9a-f]{32,200}|[A-Za-z0-9+/_-]{32,400}={0,2})/gi],
    ['a mail address', !KEY, /\b[A-Za-z0-9._%+-]{1,64}@[A-Za-z0-9-]{1,63}(?:\.[A-Za-z0-9-]{1,63}){1,5}\b/g],
    ['a card number', !KEY, /\b\d(?:[ -]?\d){12,18}\b/g, s => luhn(s)],
    ['a bank account', !KEY, /\b[A-Z]{2}\d{2}(?: ?[A-Z0-9]{4}){2,7}(?: ?[A-Z0-9]{1,3})?\b/g],
    ['a telephone number', !KEY, /(?:\+|\b00)\d{1,3}(?:[ ().-]{0,2}\d{1,5}){2,6}\b|\b0\d{2,4}(?:[ .-]\d{2,5}){2,4}\b/g, s => digits(s) >= 8 && digits(s) <= 15],
]
export function look(text) {
    const all = []
    for (const [what, key, re, also] of PATTERNS) for (const m of text.matchAll(re)) if (m[0] && (!also || also(m[0]))) all.push({ at: m.index, end: m.index + m[0].length, what, key })
    all.sort((a, b) => a.at - b.at || b.key - a.key || b.end - a.end)
    const out = []
    for (const f of all) { const last = out.at(-1); if (!last || f.at >= last.end) out.push(f); else { last.end = Math.max(last.end, f.end); if (f.key && !last.key) { last.key = true; last.what = f.what } } }
    return out
}
/** For the reader: how many of each kind, and never the text. */
export const count = text => Object.entries(look(text).reduce((n, f) => ({ ...n, [f.what]: (n[f.what] ?? 0) + 1 }), {})).map(([what, n]) => ({ what, n, key: PATTERNS.find(p => p[0] === what)[1] }))
