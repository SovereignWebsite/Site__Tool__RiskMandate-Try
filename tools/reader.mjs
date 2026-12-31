#!/usr/bin/env node
/* reader.mjs: the tools of the one who reads the lane of this page (cl-1.rm.evidence@dinis). It asks no server, holds no key and no token: they come from files that you name.
 * It never prints a token, a key, a name of a file or a word of a try. Those are material, and stand in the folder that it writes.
 *
 *   node tools/reader.mjs card --picture <file> | --text-file <file> [--pin <new file>]
 *     reads the public key that a person pasted (PNG, JPEG or WebP, or the text card....), and prints its name, date and both fingerprints. --pin writes the public keys down.
 *     Pin only what the person pasted in your session. What came through the lane is never a reason to pin.
 *   node tools/reader.mjs setup --pinned <file> --token-file <file> --bundle <your public bundle.json> --out <new file.png>
 *     the set-up picture for that one browser. The lane and the reader are the ones of site/app/config.mjs, and it stops when your bundle is another one.
 *   node tools/reader.mjs read --pinned <file> --messages <folder> --key-file <private PEM> [--pass-file <file>] --bundle <your public bundle.json> --out <folder>
 *     opens each fetched message (a file with the payload, or JSON with it as "content" or "payload"), takes only what the pinned key signed, and puts the tries together.
 *     A whole try goes to <out>/<its number>/: record.json, and its files as 01.md, 02.png ... A closed file is written as 03.closed, and nothing looks into it.
 *     A try with a fault is not written. One that is there already is not written again.
 * card with --picture, and setup, need Playwright: the drawing is read and made in a browser without a network. Apache 2.0. */
import { readFile, writeFile, mkdir, readdir, stat } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { createPrivateKey } from 'node:crypto'
import { createRequire } from 'node:module'
import path from 'node:path'
import * as E from '../site/assets/feedback/envelope.mjs'
import * as U from '../site/assets/feedback/setup.mjs'
import * as Card from '../site/assets/secret/key-card.mjs'
import * as C from '../site/api/v0.1.3/send/send-crypto.js'
import * as P from '../site/app/parts.mjs'
import { look } from '../site/app/look.mjs'
import { LANE, MOST, READER } from '../site/app/config.mjs'
const SITE = path.join(import.meta.dirname, '../site'), RSA = { name: 'RSA-OAEP', hash: 'SHA-256' }, P256 = { name: 'ECDSA', namedCurve: 'P-256' }, subtle = crypto.subtle
const b64 = b => Buffer.from(b).toString('base64'), un = s => new Uint8Array(Buffer.from(s, 'base64')), der = pem => un(pem.replace(/-----[^-]+-----|\s/g, ''))
export class ReaderError extends Error {}
const stop = m => { throw new ReaderError(m) }

/** A key, a passphrase or a token, from its file: only the end of the last line is taken off, and nobody else on this machine may read the file (cl-1.security.semgrep). */
export async function secretFrom(file) {
    const s = await stat(file).catch(() => stop('A file with a key, a passphrase or a token is not there.')); if (process.platform !== 'win32' && s.mode & 0o077) stop('Others on this machine can read a file with a key, a passphrase or a token. Write: chmod 600 <the file>')
    return (await readFile(file, 'utf8')).replace(/\r?\n$/, '')
}

/** A page in a browser that can reach nothing: only the files of site/, at an address that does not exist. */
async function inBrowser(f) {
    const { chromium } = createRequire(import.meta.url)('playwright'), T = { '.mjs': 'text/javascript', '.js': 'text/javascript' }, b = await chromium.launch()
    try {
        const c = await b.newContext(); await c.route('**/*', async r => { const u = new URL(r.request().url()), at = path.join(SITE, decodeURIComponent(u.pathname))
            if (u.origin !== 'https://reader.invalid') return r.abort(); if (u.pathname === '/') return r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>reader</title>' })
            return at.startsWith(SITE + path.sep) && T[path.extname(at)] && existsSync(at) ? r.fulfill({ contentType: T[path.extname(at)], body: await readFile(at) }) : r.fulfill({ status: 404 }) })
        const page = await c.newPage(); await page.goto('https://reader.invalid/'); return await f(page)
    } finally { await b.close() }
}

/** The bytes of a card, from the text that the page copies. */
export function cardFromText(text) { const m = /^card\.([A-Za-z0-9_-]{100,4000})$/.exec(text.trim()); if (!m || Card.CARD !== 'card.') stop('This text is not a key of the page.'); return new Uint8Array(Buffer.from(m[1], 'base64url')) }
export async function cardFromPicture(bytes) {
    const found = await inBrowser(page => page.evaluate(async b => { const [D, I] = await Promise.all(['/assets/secret/kinds/drawn.mjs', '/assets/secret/picture.mjs'].map(x => import(x)))
        const p = await I.loadPicture(new File([Uint8Array.from(atob(b), c => c.charCodeAt(0))], 'card')).catch(() => null); if (!p) return null; try { const l = D.default.read(p); return l?.length ? btoa(String.fromCharCode(...l[0])) : null } finally { p.close() } }, b64(bytes)))
    const strip = found && Card.fromStrip(un(found)); if (strip?.kind !== 'card') stop('No key of the page was found in this picture. Ask for it as text.'); return strip.bytes
}
/** The checked card, as it is written down: public keys only. */
export async function pin(bytes) { const c = await Card.readCard(bytes); return { name: c.name, made: c.made, fingerprint: c.fingerprint, signing_fingerprint: c.signingFingerprint, encrypt: b64(c.encSpki), sign: b64(c.signSpki) } }
const theReader = async bundle => { if (await P.sha256(der(bundle.encrypt)) !== READER.encrypt || await P.sha256(der(bundle.sign)) !== READER.sign) stop('This bundle is not the reader that the page names in site/app/config.mjs.') }
const inTime = (pinned, now) => { if (!(now <= pinned.made + MOST.days * 86400e3)) stop(`The pinned key is older than ${MOST.days} days. The person makes a new one.`) }

/** The set-up picture, for the one browser whose card was pinned. */
export async function setupPicture({ pinned, token, bundle, reader = theReader, lane = LANE, now = Date.now() }) {
    await reader(bundle); inTime(pinned, now); const text = U.text({ endpoint: lane.endpoint, vault: lane.vault, token, bundle }); await U.read(text)          // checked as the page will check it
    return Buffer.from(await inBrowser(page => page.evaluate(async ([text, to, who]) => {
        const [S, G, X] = await Promise.all(['/api/v0.1.3/send/send-secret.js', '/assets/secret/drawn/engine.mjs', '/assets/secret/drawn/png.mjs'].map(x => import(x)))
        const key = await crypto.subtle.importKey('spki', Uint8Array.from(atob(to), c => c.charCodeAt(0)), { name: 'RSA-OAEP', hash: 'SHA-256' }, true, ['encrypt'])
        const bytes = await S.seal({ text, template: 'evidence', opens: 'person', to: key, endsAt: null }), c = document.createElement('canvas')
        await G.drawCard(c, { bytes, drawing: 0, words: { brand: 'RiskMandate', site: '', title: 'Set-up, for one browser', who, how: 'Drop it on the page, or paste it there', note: '', until: 'No other browser can open it' } })
        const b = new Uint8Array(await (await X.toPng(c)).arrayBuffer()); let s = ''; for (const x of b) s += String.fromCharCode(x); return btoa(s)
    }, [text, pinned.encrypt, `For the key ${pinned.fingerprint}`])), 'base64')
}

/** The private key of the reader, from its PEM, locked or not. It can not be taken out again. */
export async function openKey(pem, passphrase) {
    let key; try { key = createPrivateKey({ key: pem, format: 'pem', ...passphrase ? { passphrase } : {} }) } catch { stop('The private key could not be opened.') }          // no words of the error: they are about a key
    return subtle.importKey('pkcs8', key.export({ type: 'pkcs8', format: 'der' }), RSA, false, ['decrypt'])
}

/** messages: the payloads. Gives { tries, waiting, strange, apart: { reason: how many } }. Only what the one pinned key signed is put together. */
export async function readTries({ messages, pinned, privateKey, me, now = Date.now() }) {
    const key = await subtle.importKey('spki', un(pinned.sign), P256, true, ['verify']), signers = new Map([[await E.signerOf(key), key]]), got = [], apart = {}
    for (const payload of messages) try { const g = await E.open({ send: { crypto: C }, payload, privateKey, me, signers, now }); if (g.record.at > pinned.made + MOST.days * 86400e3) throw Object.assign(new Error(), { code: 'after its 90 days' }); got.push(g) } catch (e) { const why = E.SAY[e.code] || e.code === 'after its 90 days' ? e.code : 'damaged'; apart[why] = (apart[why] ?? 0) + 1 }
    return { ...await P.assemble(got), apart }
}
const END = { 'text/markdown': 'md', 'text/plain': 'txt', 'application/json': 'json', 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' }
/** Writes the whole tries, and gives lines with numbers, sizes and kinds of faults only: a record is written by somebody else, also when it is signed. */
export async function writeTries({ tries, waiting, strange, apart }, out) {
    const say = [`${tries.length} tries, ${waiting.length} not whole yet, ${strange.length} strange messages`, ...Object.entries(apart).map(([why, n]) => `apart, ${why}: ${n}`)]; await mkdir(out, { recursive: true, mode: 0o700 })
    for (const t of tries) {
        const n = t.id.slice(0, 6), to = path.join(out, t.id)
        if (t.faults.length) { say.push(`${n}: NOT WRITTEN, faults: ${[...new Set(t.faults.map(f => f.split(':')[0]))].join(', ')}`); continue }
        if (existsSync(to)) { say.push(`${n}: written before`); continue }
        const marks = {}, mark = text => { for (const f of look(text)) marks[f.what] = (marks[f.what] ?? 0) + 1, f.key && (marks.key = true) }, names = []
        for (const x of ['app', 'model', 'far', 'own', 'change']) mark(String(t.record[x] ?? ''))
        await mkdir(to, { mode: 0o700 })
        for (const [i, f] of t.files.entries()) { const as = `${String(i + 1).padStart(2, '0')}.${f.closed ? 'closed' : END[f.type] ?? 'closed'}`; names.push(as); mark(f.name); if (/\.(md|txt|json)$/.test(as)) mark(new TextDecoder().decode(f.bytes)); await writeFile(path.join(to, as), f.bytes, { mode: 0o600, flag: 'wx' }) }
        await writeFile(path.join(to, 'record.json'), JSON.stringify({ ...t.record, files: t.files.map(({ bytes, ...f }, i) => ({ as: names[i], ...f })) }, null, 1) + '\n', { mode: 0o600, flag: 'wx' })
        const { key, ...kinds } = marks
        say.push(`${n}: whole, ${t.files.length} files`, ...t.files.map((f, i) => `  ${names[i]}, ${f.size} bytes, sha256 ${f.sha256.slice(0, 12)}${names[i].endsWith('.closed') ? `, closed${f.look ? ', with the wish to look inside: ask the person first' : ''}` : ''}`), ...Object.entries(kinds).map(([w, c]) => `  looks like ${w}: ${c}`), ...key ? ['  STOP: something looks like a key. Do not read on. Tell the person.'] : [])
    }
    return say
}

async function main() {
    const [what, ...rest] = process.argv.slice(2), a = {}; for (let i = 0; i < rest.length; i += 2) { if (!rest[i].startsWith('--') || rest[i + 1] === undefined) stop(`${rest[i]}: each one is --name and a value`); a[rest[i].slice(2)] = rest[i + 1] }
    const need = k => a[k] ?? stop(`--${k} is missing`), text = async k => (await readFile(need(k), 'utf8')).trim(), json = async k => { try { return JSON.parse(await text(k)) } catch (e) { if (e instanceof ReaderError) throw e; stop(`--${k}: this file could not be read as JSON`) } }
    const bundleOf = async () => { const b = await json('bundle'); return b.bundle ?? b }          // the public bundle by itself, or a file of site/keys/
    if (what === 'card') {
        const p = await pin(a.picture ? await cardFromPicture(await readFile(a.picture)) : cardFromText(await text('text-file')))
        console.log(`name: ${p.name}\nmade: ${new Date(p.made).toISOString()}\nkey: ${p.fingerprint}\nsigns: ${p.signing_fingerprint}`)
        if (a.pin) { await writeFile(a.pin, JSON.stringify(p, null, 1) + '\n', { mode: 0o600, flag: 'wx' }); console.log('pinned') }
    } else if (what === 'setup') {
        const pinned = await json('pinned'), out = need('out'), png = await setupPicture({ pinned, token: await secretFrom(need('token-file')), bundle: await bundleOf() })
        await writeFile(out, png, { mode: 0o600, flag: 'wx' }); console.log(`written: the set-up picture for ${pinned.fingerprint}, lane ${LANE.vault}`)
    } else if (what === 'read') {
        const pinned = await json('pinned'), bundle = await bundleOf(); await theReader(bundle)
        const privateKey = await openKey(await secretFrom(need('key-file')), a['pass-file'] ? await secretFrom(a['pass-file']) : undefined), me = await subtle.importKey('spki', der(bundle.encrypt), RSA, true, ['encrypt'])
        const dir = need('messages'), messages = []; for (const f of (await readdir(dir, { withFileTypes: true })).filter(f => f.isFile()).map(f => f.name).sort()) { const s = (await readFile(path.join(dir, f), 'utf8')).trim(); let j = null; if (s.startsWith('{')) try { j = JSON.parse(s) } catch { /* damaged: counted below */ } messages.push(j ? j.content ?? j.payload : s) }
        console.log((await writeTries(await readTries({ messages, pinned, privateKey, me }), need('out'))).join('\n'))
    } else stop('node tools/reader.mjs card ... | setup ... | read ... (see the top of this file)')
}
if (process.argv[1] && import.meta.url === new URL(`file://${path.resolve(process.argv[1])}`).href) main().catch(e => { console.error(e instanceof ReaderError || e instanceof Card.CardError ? e.message : `It stopped: ${e.code ?? e.name}`); process.exit(1) })
