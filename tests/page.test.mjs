// What can be said of the page without a browser. The browser tests are in tests/browser/. Apache 2.0.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { execFileSync } from 'node:child_process'
import { generateKeyPairSync, createHash } from 'node:crypto'
import { chmodSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import * as F from '../site/app/config.mjs'
import * as E from '../site/assets/feedback/envelope.mjs'
import * as C from '../site/api/v0.1.3/send/send-crypto.js'
import * as P from '../site/app/parts.mjs'
import * as R from '../tools/reader.mjs'
const SITE = path.join(import.meta.dirname, '../site'), read = f => readFileSync(path.join(SITE, f), 'utf8'), sha = b => createHash('sha256').update(b).digest('hex')
const files = readdirSync(SITE, { recursive: true, withFileTypes: true }).filter(e => e.isFile()).map(e => path.relative(SITE, path.join(e.parentPath, e.name))), app = files.filter(f => f.startsWith('app/'))

test('the copies of SGit Send are the copies', () => { assert.match(execFileSync('node', [path.join(import.meta.dirname, '../tools/copies.mjs'), '--check']).toString(), /^24 copies: 22 byte for byte, 2 as in changes\.diff/) })
test('the policy for the browser is this one, word for word', () => {
    const csp = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' blob:; connect-src https://dev.send.sgraph.ai/api/vault/append/write/hj9n1vh7; base-uri 'none'; form-action 'none'; require-trusted-types-for 'script'; trusted-types 'none'"
    const h = read('index.html'); assert.equal(h.match(/http-equiv="Content-Security-Policy" content="([^"]*)"/)[1], csp); assert.equal(h.match(/http-equiv/g).length, 1)
    assert.ok(h.indexOf('Content-Security-Policy') < h.indexOf('<link')); assert.ok(csp.includes(`connect-src ${F.ADD};`)); assert.deepEqual(h.match(/<script[^>]*>/g), ['<script type="module" src="app/page.mjs">'])
})
test('the address is the one of the site', () => { assert.equal(read('CNAME').trim(), F.HOST) })
test('each picture is the one that config.mjs names, and no other is there', () => {
    const offered = F.PICTURES.filter(p => !p.old); for (const p of offered) assert.equal(sha(readFileSync(path.join(SITE, 'pictures', p.file))), p.sha256, p.file)
    assert.deepEqual(files.filter(f => f.startsWith('pictures/')).sort(), offered.map(p => 'pictures/' + p.file).sort()); assert.equal(new Set(F.PICTURES.map(p => p.id)).size, F.PICTURES.length)
})
test('one place sends, and nothing is shown as a page', () => {
    for (const f of app) { const s = read(f).replace(/^\s*\/\/.*$/gm, ''); assert.equal((s.match(/\bfetch\(/g) ?? []).length, f === 'app/lane.mjs' ? 1 : 0, f)
        assert.doesNotMatch(s, /innerHTML|outerHTML|insertAdjacentHTML|document\.write|\beval\(|new Function|XMLHttpRequest|sendBeacon|WebSocket|EventSource|localStorage|document\.cookie|srcdoc|DOMParser/, f); assert.doesNotMatch(s, /from ['"]\/|import\(/, `${f}: imports are relative, so that the build gives all of them the same version`) }
})
test('every other page at this address has no code: what a browser keeps is shared by all of them', () => {
    const pages = files.filter(f => /\.(html?|svg|xhtml|xml)$/.test(f)); assert.ok(pages.includes('index.html'))
    for (const f of pages.filter(f => f !== 'index.html')) assert.doesNotMatch(read(f), /<(?:script|iframe|object|embed|base|form|frame|portal)\b|\son[a-z]+\s*=|javascript:|srcdoc/i, f)
    assert.deepEqual(files.filter(f => /\.(m?js|wasm)$/.test(f) && !/^(app|api|assets\/(feedback|secret))\//.test(f)), [])
})
test('the reader opens its own locked key, and puts together only what the pinned key signed', async () => {
    const rsa = generateKeyPairSync('rsa', { modulusLength: 4096 }), pem = rsa.privateKey.export({ type: 'pkcs8', format: 'pem', cipher: 'aes-256-cbc', passphrase: 'made up' }), privateKey = await R.openKey(pem, 'made up')
    assert.equal(privateKey.extractable, false); await assert.rejects(R.openKey(pem, 'another'), /could not be opened/)
    const me = await crypto.subtle.importKey('spki', rsa.publicKey.export({ type: 'spki', format: 'der' }), { name: 'RSA-OAEP', hash: 'SHA-256' }, true, ['encrypt']), signer = await E.makeSigner(), other = await E.makeSigner(), send = { crypto: C }, now = Date.now()
    const file = { id: P.newId(), name: 'a "name" to keep quiet.md', type: 'text/markdown', bytes: E.encode('words to keep quiet, sk-made-up-0123456789abcdef') }; file.sha256 = await P.sha256(file.bytes)
    const t = { id: P.newId(), at: now, picture: { id: 'one-job', sha256: 'x' }, app: 'made up', model: '', switched: false, chat: '', device: '', how: '', far: '', own: '', change: '' }
    const seal = (s, text, f, id = P.newId()) => E.seal({ send, signer: s, to: { encryptKey: me }, record: E.record({ on: P.ON, version: 'test', text, id, now, image: f && { type: f.type, bytes: f.bytes } }) })
    const messages = [await seal(signer, P.fileText(t.id, file), file, file.id), await seal(signer, P.recordText(t, [file]), null, t.id), await seal(other, P.recordText({ ...t, id: P.newId() }, []), null), 'no message', undefined]
    const pinned = { made: now, sign: Buffer.from(await crypto.subtle.exportKey('spki', signer.publicKey)).toString('base64') }, r = await R.readTries({ messages, pinned, privateKey, me })
    assert.equal(r.tries.length, 1); assert.deepEqual(r.tries[0].faults, []); assert.equal(r.apart.unknown, 1); assert.equal(Object.values(r.apart).reduce((a, b) => a + b), 3)
    const out = mkdtempSync(path.join(os.tmpdir(), 'rm-try-')); try { const say = (await R.writeTries(r, out)).join('\n'); assert.match(say, /STOP: something looks like a key/); assert.doesNotMatch(say, /quiet|sk-made/); assert.deepEqual(readdirSync(path.join(out, t.id)).sort(), ['01.md', 'record.json']) } finally { rmSync(out, { recursive: true }) }
    const old = await R.readTries({ messages, pinned: { ...pinned, made: now - 91 * 86400e3 }, privateKey, me }); assert.equal(old.tries.length, 0); assert.equal(old.apart['after its 90 days'], 2)
})
test('a file with a secret is read as it is, and not when others can read it', async () => {
    const d = mkdtempSync(path.join(os.tmpdir(), 'rm-try-')), f = path.join(d, 'pass'); try { writeFileSync(f, ' ends in a space \n', { mode: 0o600 }); assert.equal(await R.secretFrom(f), ' ends in a space '); chmodSync(f, 0o640); if (process.platform !== 'win32') await assert.rejects(R.secretFrom(f), /Others on this machine/); await assert.rejects(R.secretFrom(path.join(d, 'none')), /not there/) } finally { rmSync(d, { recursive: true }) }
})
test('the set-up picture is made for the reader of the page only, and not for an old key', async () => {
    const pem = (t, o) => generateKeyPairSync(t, o).publicKey.export({ type: 'spki', format: 'pem' }), bundle = { label: 'cl-1.rm.evidence@dinis', encrypt: pem('rsa', { modulusLength: 4096 }), sign: pem('ec', { namedCurve: 'P-256' }) }
    await assert.rejects(R.setupPicture({ pinned: { made: Date.now() }, token: 'made-up-token-0123456789', bundle }), /not the reader/); await assert.rejects(R.setupPicture({ pinned: { made: Date.now() - 91 * 86400e3 }, token: 'made-up-token-0123456789', bundle, reader: () => {} }), /older than 90 days/)
    assert.throws(() => R.cardFromText('card.no'), /not a key/)
})
