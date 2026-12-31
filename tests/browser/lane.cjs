// A made-up reader, a made-up lane and a browser, for the tests. The page is served at its own address, inside this browser only: nothing leaves this machine. The keys are made for
// each run, stay in memory, and are never printed or written. Apache 2.0.
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), { createHash, webcrypto: { subtle } } = require('crypto')
const WWW = path.resolve(process.env.SITE || path.join(__dirname, '../../site')), T = { '.mjs': 'text/javascript', '.js': 'text/javascript', '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg' }
const sha = b => createHash('sha256').update(b).digest('hex'), pem = b => `-----BEGIN PUBLIC KEY-----\n${Buffer.from(b).toString('base64').match(/.{1,64}/g).join('\n')}\n-----END PUBLIC KEY-----\n`
exports.WWW = WWW
exports.HOST = 'https://riskmandate-try.tool.sovereignweb.site'
exports.ADD = 'https://dev.send.sgraph.ai/api/vault/append/write/hj9n1vh7'
exports.reader = async label => {
    const e = await subtle.generateKey({ name: 'RSA-OAEP', modulusLength: 4096, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['encrypt', 'decrypt']), s = await subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])
    const es = Buffer.from(await subtle.exportKey('spki', e.publicKey)), ss = Buffer.from(await subtle.exportKey('spki', s.publicKey))
    return { e, s, encrypt: sha(es), sign: sha(ss), bundle: { label, encrypt: pem(es), sign: pem(ss), fingerprint: 'sha256:' + sha(es).slice(0, 16), signing_fingerprint: 'sha256:' + sha(ss).slice(0, 16) } }
}
/** answer(n, body): the status that the made-up lane gives to call number n. */
exports.start = async ({ reader, host = exports.HOST, answer = () => 200, ...how }) => {
    const browser = await chromium.launch(), ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, permissions: ['clipboard-read', 'clipboard-write'], ...how }), lane = [], other = [], errors = []; let n = 0
    const real = fs.readFileSync(path.join(WWW, 'app/config.mjs'), 'utf8').replace(/encrypt: '[0-9a-f]{64}'/, `encrypt: '${reader.encrypt}'`).replace(/sign: '[0-9a-f]{64}'/, `sign: '${reader.sign}'`)
    await ctx.route('**/*', async route => {
        const q = route.request(), u = new URL(q.url())
        if (u.origin === host && q.method() === 'GET') { const p = u.pathname === '/' ? '/index.html' : decodeURIComponent(u.pathname), f = path.join(WWW, p); if (!f.startsWith(WWW) || !fs.existsSync(f)) { other.push(q.url()); return route.fulfill({ status: 404 }) } return route.fulfill({ contentType: T[path.extname(f)], body: p === '/app/config.mjs' ? real : fs.readFileSync(f) }) }
        const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type' }
        if (q.url() === exports.ADD && q.method() === 'OPTIONS') return route.fulfill({ status: 200, headers: cors })
        if (q.url() === exports.ADD && q.method() === 'POST') { const body = q.postDataJSON(), status = answer(n++, body); if (status === 200) lane.push({ ...body, headers: q.headers(), size: q.postData().length }); return route.fulfill({ status, headers: cors, contentType: 'application/json', body: JSON.stringify(status === 200 ? { ok: true } : { detail: 'no' }) }) }
        if (u.origin === 'https://frame.example') return route.fulfill({ contentType: 'text/html', body: `<iframe src="${host}/" width="800" height="600"></iframe>` })
        other.push(q.url()); return route.abort()
    })
    const page = await ctx.newPage(); page.on('pageerror', e => errors.push(e.message)); page.on('console', m => ['error', 'warning'].includes(m.type()) && errors.push(m.text()))
    return { browser, ctx, page, lane, other, errors, open: async () => { await page.goto(host + '/'); await page.waitForSelector('html[data-ready=yes]') }, quiet: () => errors.splice(0) }
}
const tools = () => import(path.join(__dirname, '../../tools/reader.mjs'))
exports.pin = async cardPng => { const R = await tools(); return R.pin(await R.cardFromPicture(cardPng)) }
/** The set-up picture for the key on the page, made by the tool of the reader, for a made-up reader. */
exports.setupPicture = async (page, cardPng, bundle, { vault = 'hj9n1vh7', token = 'made-up-token-0123456789' } = {}) => (await tools()).setupPicture({ pinned: await exports.pin(cardPng), token, bundle, reader: () => {}, lane: { endpoint: 'https://dev.send.sgraph.ai', vault } })
/** What the reader does, with its own tool: opens every message with its key, takes only the signer that it pinned, and puts the tries together. */
exports.read = async (page, reader, lane, signKeySpki) => {
    const R = await tools(), E = await import(path.join(WWW, 'assets/feedback/envelope.mjs')), C = await import(path.join(WWW, 'api/v0.1.3/send/send-crypto.js')), P = await import(path.join(WWW, 'app/parts.mjs')), pinned = { made: Date.now(), sign: Buffer.from(signKeySpki).toString('base64') }
    const r = await R.readTries({ messages: lane.map(m => m.payload), pinned, privateKey: reader.e.privateKey, me: reader.e.publicKey }), apart = Object.entries(r.apart).flatMap(([why, n]) => Array(n).fill(why))
    const key = await subtle.importKey('spki', signKeySpki, { name: 'ECDSA', namedCurve: 'P-256' }, true, ['verify']), signers = new Map([[await E.signerOf(key), key]]), got = []
    for (const m of lane) try { got.push(await E.open({ send: { crypto: C }, payload: m.payload, privateKey: reader.e.privateKey, me: reader.e.publicKey, signers })) } catch { /* counted by the tool */ }
    return { ...r, got, apart, assemble: P.assemble, write: out => R.writeTries(r, out) }
}
