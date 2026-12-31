// parts.mjs: one try, as messages. Each file is a message of its own, and the record comes last and names them all, so that half a try is never taken for a whole one.
// The page makes them, and the reader checks them with the same code: assemble(). The envelope around each one is envelope.mjs. Apache 2.0.
import { MOST } from './config.mjs'
export const ON = '/try/', V = 1
const hex = bytes => [...bytes].map(b => b.toString(16).padStart(2, '0')).join('')
export const newId = () => hex(crypto.getRandomValues(new Uint8Array(16)))
export const sha256 = async bytes => hex(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)))
const ID = /^[0-9a-f]{32}$/, HASH = /^[0-9a-f]{64}$/
/** A name for a file, as a person sees it: no path, no letters that a page can not show. */
export const cleanName = s => String(s ?? '').normalize('NFC').replace(/[\p{Cc}\p{Cf}\p{Co}\p{Cs}\u2028\u2029]/gu, '').replace(/[\\/:*?"<>|]/g, '_').replace(/^\.+/, '').trim().slice(0, 120) || 'file'

/** f: { id, name, type, bytes, sha256, closed, look }. The text of its message: the number of the try is in each part (security, 30 December 2026). */
export const fileText = (id, f) => JSON.stringify({ v: V, kind: 'file', try: id, file: f.id, name: f.name, type: f.type, size: f.bytes.length, sha256: f.sha256 })
/** t: { id, at, picture: { id, sha256 }, app, model, switched, chat, device, how, far, own, change }. at: milliseconds since 1970, in UTC. model, switched (the model changed during
 *  the chat), chat and change can be empty. device, how and chat are
 *  'not said' when nobody chose, and switched is false then too: no answer, and not a no. closed: the reader opens it only after a yes in its session. look: "Please look inside this", a wish. */
export const recordText = (t, files) => JSON.stringify({ v: V, kind: 'record', try: t.id, at: t.at, picture: t.picture, app: t.app, model: t.model, switched: !!t.switched, chat: t.chat, device: t.device, how: t.how, far: t.far, own: t.own, change: t.change,
    files: files.map(f => ({ file: f.id, name: f.name, type: f.type, size: f.bytes.length, sha256: f.sha256, closed: !!f.closed, look: !!f.look })) })

const parse = text => { try { const j = JSON.parse(text); return j && j.v === V && ID.test(j.try) ? j : null } catch { return null } }
/** For the reader. got: what envelope.mjs gave for each message, [{ record, signer }], in any order, a message that came twice too.
 *  Gives { tries: [{ id, signer, at, record, files: [{ ..., bytes }], faults }], waiting: [{ id, signer, files }], strange }. A try with a fault is not to be read. */
export async function assemble(got) {
    const seen = new Set(), files = new Map(), records = [], strange = []
    for (const { record: r, signer } of got) {
        if (seen.has(`${signer} ${r.id}`)) continue
        seen.add(`${signer} ${r.id}`)
        const j = r.on === ON ? parse(r.text) : null
        if (j?.kind === 'file' && ID.test(j.file) && r.image) { const k = `${signer} ${j.try}`; files.set(k, [...files.get(k) ?? [], { ...j, bytes: Uint8Array.from(atob(r.image.data), c => c.charCodeAt(0)), sent: r.image.type }]) }
        else if (j?.kind === 'record' && Array.isArray(j.files) && !r.image) records.push({ k: `${signer} ${j.try}`, signer, at: r.at, j })
        else strange.push(r.id)
    }
    const tries = []
    for (const { k, signer, at, j } of records) {
        const here = files.get(k) ?? [], faults = [], whole = []
        if (tries.some(t => t.id === j.try && t.signer === signer)) { strange.push(j.try); continue }
        if (j.files.length > MOST.files + 1) faults.push('too many files')
        for (const f of j.files.slice(0, MOST.files + 1)) {
            const mine = here.filter(x => x.file === f?.file)
            if (mine.length !== 1) { faults.push(`${mine.length ? 'twice' : 'missing'}: ${f?.file}`); continue }
            const b = mine[0].bytes
            if (!HASH.test(f.sha256) || b.length !== f.size || b.length > MOST.file || await sha256(b) !== f.sha256) { faults.push(`changed: ${f.file}`); continue }
            whole.push({ file: f.file, name: cleanName(f.name), type: String(f.type), size: f.size, sha256: f.sha256, closed: f.closed !== false, look: f.look === true, bytes: b })
        }
        if (here.some(x => !j.files.some(f => f?.file === x.file))) faults.push('a file that the record does not name')
        tries.push({ id: j.try, signer, at, record: j, files: whole, faults })
    }
    const waiting = [...files].filter(([k]) => !records.some(r => r.k === k)).map(([k, l]) => ({ id: k.split(' ')[1], signer: k.split(' ')[0], files: l.length }))
    return { tries, waiting, strange }
}
