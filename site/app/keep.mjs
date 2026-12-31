// keep.mjs: what stays in this browser, in one IndexedDB: two key pairs, the set-up, the try that is being written, and the list. No private key can be copied out: they are
// CryptoKeys made with extractable false. The set-up and the try are encrypted (AES-GCM, keys of the same kind).
// That stops somebody who reads the database as it is, and nothing more: the keys are in the same files of the browser, so whoever has those files can still open it, and so can
// code on this page. What protects is "Forget everything here" (cl-1.security.semgrep, 30 December 2026). Apache 2.0.
import * as E from '../assets/feedback/envelope.mjs'
import { HOST, MOST } from './config.mjs'
const NAME = 'rm-try', STORE = 'kept', DAY = 86400e3
const RSA = { name: 'RSA-OAEP', modulusLength: 4096, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }
/** Keys belong to a whole address, so this page makes them on its own only, or on this machine for a test. */
export const atHome = () => location.hostname === HOST && location.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(location.hostname)
const ask = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error) })
const open = () => { const r = indexedDB.open(NAME, 1); r.onupgradeneeded = () => r.result.createObjectStore(STORE); return ask(r) }
async function run(mode, f) { const d = await open(); try { const t = d.transaction(STORE, mode), done = new Promise((ok, no) => { t.oncomplete = ok; t.onabort = t.onerror = () => no(t.error) }), out = await ask(f(t.objectStore(STORE))); await done; return out } finally { d.close() } }
export const get = k => run('readonly', s => s.get(k)), put = (k, v) => run('readwrite', s => s.put(v, k)), drop = k => run('readwrite', s => s.delete(k))

/** { encrypt: pair, sign: pair, made }, or null. After 90 days it is over: a new key, and a new set-up picture. */
export async function keys() { const k = await get('keys'); return k && { ...k, ends: k.made + MOST.days * DAY, over: Date.now() > k.made + MOST.days * DAY } }
export async function makeKeys() {
    if (!atHome()) throw new Error('This page makes keys only at its own address.')
    const k = { encrypt: await crypto.subtle.generateKey(RSA, false, ['encrypt', 'decrypt']), sign: await E.makeSigner(), made: Date.now() }
    await put('keys', k); await drop('setup'); navigator.storage?.persist?.().catch(() => {}); return keys()
}

// ---------- the set-up, with the token that adds: encrypted like the try, with a key of its own ----------
const AES = { name: 'AES-GCM', length: 256 }, SETUP = new TextEncoder().encode('setup')
export async function putSetup(text) { const key = await crypto.subtle.generateKey(AES, false, ['encrypt', 'decrypt']), iv = crypto.getRandomValues(new Uint8Array(12)); await put('setup', { key, iv, data: await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: SETUP }, key, new TextEncoder().encode(text)) }) }
export async function getSetup() { const r = await get('setup'); return r ? new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: r.iv, additionalData: SETUP }, r.key, r.data)) : null }

// ---------- the try that is being written ----------
const encode = s => new TextEncoder().encode(s)
async function draftKey() { let k = await get('draft key'); if (!k) { k = await crypto.subtle.generateKey(AES, false, ['encrypt', 'decrypt']); await put('draft key', k) } return k }
async function seal(name, bytes) { const iv = crypto.getRandomValues(new Uint8Array(12)); await put('draft ' + name, { iv, data: await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: encode(name) }, await draftKey(), bytes) }) }
async function unseal(name) { const r = await get('draft ' + name); return r ? new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: r.iv, additionalData: encode(name) }, await draftKey(), r.data)) : null }
/** d: what the page has in its fields, with files: [{ id, ..., bytes }]. The bytes of a file are written once. */
let last = Promise.resolve(); const written = new Set()
export const saveDraft = d => last = last.catch(() => {}).then(async () => {
    for (const f of d.files) if (!written.has(f.id)) { await seal('file ' + f.id, f.bytes); written.add(f.id) }
    await seal('try', encode(JSON.stringify({ ...d, saved: Date.now(), files: d.files.map(({ bytes, ...f }) => f) })))
    for (const id of [...written]) if (!d.files.some(f => f.id === id)) { await drop('draft file ' + id); written.delete(id) }
})
export async function loadDraft() {
    try {
        const b = await unseal('try'); if (!b) return null
        const d = JSON.parse(new TextDecoder().decode(b)); if (Date.now() > d.saved + MOST.draftDays * DAY) { await dropDraft(); return null }
        const files = []; for (const f of d.files) { const bytes = await unseal('file ' + f.id); if (bytes) { files.push({ ...f, bytes }); written.add(f.id) } }
        return { ...d, files }
    } catch { await dropDraft(); return null }
}
export const dropDraft = () => last = last.catch(() => {}).then(async () => { const all = await run('readonly', s => s.getAllKeys()); for (const k of all) if (String(k).startsWith('draft')) await drop(k); written.clear() })

// ---------- the list, and forgetting ----------
export const sent = async () => await get('sent') ?? []
export const setSent = l => put('sent', l.slice(0, 200))
export async function forget() { await last.catch(() => {}); await new Promise((ok, no) => { const r = indexedDB.deleteDatabase(NAME); r.onsuccess = ok; r.onerror = () => no(r.error); r.onblocked = () => no(new Error('This page is open in another tab. Close that one first.')) }); written.clear() }
