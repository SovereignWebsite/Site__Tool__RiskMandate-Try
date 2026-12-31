// lane.mjs: the only code of this page that writes to another computer, and to one address: the one that adds to the lane. Apache 2.0.
import * as E from '../assets/feedback/envelope.mjs'
import * as U from '../assets/feedback/setup.mjs'
import * as C from '../api/v0.1.3/send/send-crypto.js'
import * as S from '../api/v0.1.3/send/send-secret.js'
import drawn from '../assets/secret/kinds/drawn.mjs'
import { loadPicture } from '../assets/secret/picture.mjs'
import { ADD, LANE, READER, VERSION } from './config.mjs'
import { ON, sha256 } from './parts.mjs'
const send = { crypto: C }, wait = ms => new Promise(ok => setTimeout(ok, ms))
export const TRIES = [2000, 6000], BETWEEN = 400
export class LaneError extends Error { constructor(message, again) { super(message); this.again = again } }

/** The picture that the reader gave back: opened with the key of this browser, and taken only when it names the reader and the lane that config.mjs names. */
export async function readSetup(file, privateKey) {
    let found; try { const p = await loadPicture(file); try { found = drawn.read(p) } finally { p.close() } } catch { throw new Error('This is not the set-up picture, or it is damaged. Take the picture from the session again, as a file.') }
    if (!found?.length) throw new Error('There is nothing in this picture that this page can read.')
    let text; try { ({ text } = await S.open(found[0], { privateKey })) } catch { throw new Error('This picture is not for the key of this browser. Paste your key in the session again, and ask for a new one.') }
    const s = await U.read(text), spki = async k => sha256(new Uint8Array(await crypto.subtle.exportKey('spki', k)))
    if (await spki(s.to.encryptKey) !== READER.encrypt || await spki(s.to.signKey) !== READER.sign) throw new Error('This picture names another reader. Nothing was kept. Tell cl-1.rm.conductor.')
    if (s.endpoint !== LANE.endpoint || s.vault !== LANE.vault) throw new Error('This picture names another lane. Nothing was kept. Tell cl-1.rm.conductor.')
    return U.kept(s)
}
export const setupFrom = kept => U.read(U.MARK + kept)

/** One message: signed, encrypted for the reader, and added. id and at stay the same when it is sent again, so it counts once. */
export async function add({ setup, sign, id, at, text, file = null }) {
    const record = E.record({ on: ON, version: VERSION, w: 0, h: 0, text, image: file && { type: file.type, bytes: file.bytes }, id, now: at })
    const payload = await E.seal({ send, record, signer: sign, to: setup.to }), body = JSON.stringify({ append_token: setup.token, payload })
    for (let n = 0; ; n++) {
        try {
            const r = await fetch(ADD, { method: 'POST', mode: 'cors', credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer', cache: 'no-store', headers: { 'content-type': 'application/json' }, body }).catch(() => { throw new LaneError('The server did not answer.', true) })
            if (r.ok && (await r.json().catch(() => null))?.ok === true) return
            throw new LaneError(r.status === 401 || r.status === 403 || r.status === 404 ? 'The server does not know this set-up any more. Ask for a new set-up picture.' : `The server did not take it (${r.status}).`, r.status === 429 || r.status >= 500 || r.ok)
        } catch (e) { if (!e.again || n >= TRIES.length) throw e; await wait(TRIES[n]) }
    }
}
export const pause = () => wait(BETWEEN)
