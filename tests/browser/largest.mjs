// The largest file that the page takes, with the longest name of the widest letters: it fits in one message of envelope.mjs. No page and no server. Apache 2.0.
import * as E from '../../site/assets/feedback/envelope.mjs'
import * as C from '../../site/api/v0.1.3/send/send-crypto.js'
import * as P from '../../site/app/parts.mjs'
import { MOST } from '../../site/app/config.mjs'
const RSA = { name: 'RSA-OAEP', modulusLength: 4096, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, to = { encryptKey: (await crypto.subtle.generateKey(RSA, false, ['encrypt', 'decrypt'])).publicKey }, signer = await E.makeSigner()
const f = { id: P.newId(), name: '語'.repeat(120), type: 'application/octet-stream', bytes: new Uint8Array(MOST.file).fill(255), sha256: 'f'.repeat(64) }
const payload = await E.seal({ send: { crypto: C }, record: E.record({ on: P.ON, version: 'x', w: 0, h: 0, text: P.fileText(P.newId(), f), image: { type: f.type, bytes: f.bytes } }), signer, to })
console.log(`ok   ${MOST.file} bytes make ${payload.length} letters, and the most is ${E.LIMITS.payload}`)
