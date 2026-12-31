// The files that come from SGit Send, at one commit. node copies.mjs <checkout of SGit-AI/SGit-AI__Website__Send>: takes them, and makes the two changes.
// node copies.mjs --check: every file of Send in site/ is the one of copies.txt, byte for byte, and the two changed ones differ only as changes.diff says. Apache 2.0.
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { dirname, join } from 'node:path'
const HERE = import.meta.dirname, WWW = join(HERE, '../site'), sha = b => createHash('sha256').update(b).digest('hex')
const LIST = readFileSync(join(HERE, 'copies.txt'), 'utf8').trim().split('\n').map(l => { const [hash, path] = l.split(' '); return { hash, path } })
const CHANGES = {
    '/assets/feedback/envelope.mjs': [["DOMAIN = 'send.sgit.ai feedback v1\\n'", "DOMAIN = 'riskmandate evidence v1\\n'"],
        ["IMAGES = ['image/png', 'image/jpeg', 'image/webp']", "IMAGES = ['image/png', 'image/jpeg', 'image/webp', 'text/plain', 'text/markdown', 'application/json', 'application/zip', 'application/octet-stream']"]],
    '/assets/feedback/setup.mjs': [["MARK = 'feedback.'", "MARK = 'rm-evidence.'"]],
}
const changed = (path, text) => { for (const [a, b] of CHANGES[path] ?? []) { if (text.split(a).length !== 2) throw new Error(`${path}: not once: ${a}`); text = text.replace(a, () => b) } return text }
const undone = (path, text) => { for (const [a, b] of CHANGES[path] ?? []) { if (text.split(b).length !== 2) throw new Error(`${path}: not once: ${b}`); text = text.replace(b, () => a) } return text }
const lines = (path, was, now) => { const a = was.split('\n'), b = now.split('\n'); if (a.length !== b.length) throw new Error('lines were added'); return [`--- a${path}`, `+++ b${path}`, ...a.flatMap((x, i) => x === b[i] ? [] : [`@@ line ${i + 1} @@`, '-' + x, '+' + b[i]])].join('\n') }
const all = d => readdirSync(d, { recursive: true, withFileTypes: true }).filter(e => e.isFile()).map(e => join(e.parentPath, e.name).slice(WWW.length))
if (process.argv[2] === '--check') {
    const out = []
    for (const { hash, path } of LIST) { const now = readFileSync(join(WWW, path), 'utf8'), was = undone(path, now); if (sha(was) !== hash) throw new Error(`${path} is not the copy that copies.txt names`); if (CHANGES[path]) out.push(lines(path, was, now)) }
    if (out.join('\n') + '\n' !== readFileSync(join(HERE, 'changes.diff'), 'utf8')) throw new Error('changes.diff is not the difference')
    const extra = all(WWW).filter(p => /^\/(assets\/(feedback|secret)|api)\//.test(p) && !LIST.some(l => l.path === p)); if (extra.length) throw new Error('not in copies.txt: ' + extra)
    console.log(`${LIST.length} copies: ${LIST.length - Object.keys(CHANGES).length} byte for byte, ${Object.keys(CHANGES).length} as in changes.diff`)
} else {
    const from = process.argv[2], out = []
    for (const { hash, path } of LIST) { const was = readFileSync(join(from, 'website', path.startsWith('/api/') ? 'static' + path : path)); if (sha(was) !== hash) throw new Error(`${path} is another version`)
        const text = was.toString('utf8'), now = changed(path, text); if (CHANGES[path]) out.push(lines(path, text, now)); mkdirSync(dirname(join(WWW, path)), { recursive: true }); writeFileSync(join(WWW, path), CHANGES[path] ? now : was) }
    writeFileSync(join(HERE, 'changes.diff'), out.join('\n') + '\n'); console.log('taken')
}
