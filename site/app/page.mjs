// page.mjs: the page where one person hands back a try. It shows what others wrote only as text, never as a page. The keys are in keep.mjs, the one way out in lane.mjs,
// the format in parts.mjs, the look before sending in look.mjs, and who reads in config.mjs. Apache 2.0.
import './frame.mjs'
import * as F from './config.mjs'
import * as K from './keep.mjs'
import * as L from './lane.mjs'
import * as P from './parts.mjs'
import { look } from './look.mjs'
import { zip, hasZip } from './zip.mjs'
import * as Card from '../assets/secret/key-card.mjs'
import { drawCard } from '../assets/secret/drawn/engine.mjs'
import { KEY_DRAWING } from '../assets/secret/drawn/index.mjs'
import { toPng } from '../assets/secret/drawn/png.mjs'

const some = k => k.flat(9).filter(x => x !== undefined && x !== null && x !== false && x !== ''), fill = (e, ...k) => e.replaceChildren(...some(k))
const el = (t, o = {}, ...k) => { const e = document.createElement(t); for (const [a, b] of Object.entries(o ?? {})) if (b !== undefined && b !== null && b !== false) a.startsWith('on') ? e.addEventListener(a.slice(2), b) : e.setAttribute(a, b === true ? '' : b); e.append(...some(k)); return e }
const btn = (text, press, kind = 'b2', o = {}) => el('button', { type: 'button', class: kind, onclick: press, ...o }, text), p = (...t) => el('p', {}, t), k = (...t) => el('p', { class: 'k' }, t)
const kb = n => n < 1e6 ? `${Math.max(1, Math.round(n / 1000))} KB` : `${(n / 1e6).toFixed(1)} MB`, day = at => new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
const say = (where, text, stop) => { where.className = stop ? 'say stop' : 'say'; where.textContent = text }
async function copyText(text, where) { try { await navigator.clipboard.writeText(text); say(where, 'Copied.') } catch { say(where, 'Your browser did not let us copy. Select the words and copy them.') } }
async function copyImage(blob, where, done) { try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]); say(where, done); return true } catch { say(where, 'Your browser did not let us copy the picture. Save it, and put the file in the chat.'); return false } }
const save = (blob, name) => { const a = el('a', { href: URL.createObjectURL(blob), download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60e3) }
const b64url = b => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')

let keys = await K.keys().catch(() => null), setup = null, list = await K.sent().catch(() => [])
if (keys && !keys.over) { const s = await K.getSetup().catch(() => null); if (s) setup = await L.setupFrom(s).catch(() => null) }
const EMPTY = () => ({ picture: F.PICTURES[0].id, app: '', model: '', switched: false, chat: F.CHATS[0], device: F.DEVICES[0], how: F.WAYS[0], far: '', own: '', change: '', debrief: '', files: [], out: null })
let D = { ...EMPTY(), ...await K.loadDraft().catch(() => null) }, soon, sending = false
if (!F.PICTURES.some(x => x.id === D.picture)) D.picture = F.PICTURES[0].id
const keep = () => { clearTimeout(soon); if (K.atHome()) { D.saved = Date.now(); drawUntil(); return K.saveDraft(D).catch(() => say(formSays, 'This browser could not keep what you wrote. Use "Keep a copy" before you leave.', true)) } }
const until = k(''), drawUntil = () => { until.textContent = `What you write waits in this browser until you send it, encrypted with a key that stays here too. Whoever has the files of this browser can still open it.${D.saved && anything() ? ` If you do not, this page deletes it when it is opened after ${day(D.saved + F.MOST.draftDays * 86400e3)}.` : ` After ${F.MOST.draftDays} days without a change, this page deletes it.`}` }
const later = () => { clearTimeout(soon); soon = setTimeout(keep, 500) }
document.addEventListener('visibilitychange', () => { if (document.hidden && anything()) keep() })
const anything = () => !!(D.app || D.model || D.far || D.own || D.change || D.debrief || D.files.length)

// ---------- 1. the set-up ----------
const setBox = el('section', { 'aria-label': 'Set up this browser' }), setSays = el('p', { class: 'say', role: 'status' })
async function cardOf() { const bytes = await Card.makeCard({ encryptKey: keys.encrypt.publicKey, signing: keys.sign, name: 'Hand back a try', made: keys.made }), c = el('canvas', { role: 'img', 'aria-label': 'The picture with your public key. A person can not read the key in it, and a program can.' })
    await drawCard(c, { bytes: Card.toStrip(Card.CARD, bytes), drawing: KEY_DRAWING, words: { brand: 'RiskMandate', site: location.hostname.slice(0, 40), title: 'My public key', who: `For ${F.READER.name}, and nobody else`, how: 'Paste it in its session', note: '', until: 'It is no secret. It opens nothing.', says: KEY_DRAWING.says } }); return { bytes, canvas: c } }
let card = null
async function drawSetup() {
    if (!K.atHome()) return fill(setBox, p('This page makes a key only at its own address, ', el('b', {}, F.HOST), '. Here you can fill in the sheet and keep a copy.'))
    const reader = [el('b', {}, F.READER.name), ', key ', el('code', {}, F.short(F.READER.encrypt))]
    if (setup) return fill(setBox, el('p', { class: 'ok' }, el('b', {}, 'Ready. '), 'What you send goes to ', reader, '. Nobody else can open it.'), k(`This key ends on ${day(keys.ends)}. After that you make a new one.`), setSays)
    if (!keys || keys.over) return fill(setBox, p(keys?.over ? 'Your key was for 90 days, and they are over. Make a new one.' : 'Once for this browser. It makes a key that stays here, and shows its public half as a picture. The key belongs to this address: if the page moves to another one, the key does not come with it, and you make a new one.'), btn('Make my key', async e => { e.target.disabled = true; say(setSays, 'Making your key. This can take some seconds.'); try { keys = await K.makeKeys(); card = null; say(setSays, ''); await drawSetup(); setBox.querySelector('button')?.focus() } catch (x) { say(setSays, x.message, true); e.target.disabled = false } }, 'b'),
        k('No page can read the private half out, and there is no backup. If you or the browser clear the data of this site, the key is gone: you make a new one, and give it to the reader again. Safari can do that after 7 days without a visit.'), setSays)
    card ??= await cardOf(); const png = () => toPng(card.canvas)
    const input = el('input', { type: 'file', accept: 'image/*', id: 'setup-file', 'aria-label': 'The set-up picture', onchange: e => { const f = e.target.files[0]; e.target.value = ''; if (f) takeSetup(f) } })
    fill(setBox, el('h3', {}, 'First, give your key to the reader'), el('div', { class: 'two' }, el('div', { class: 'im' }, card.canvas), el('div', {}, p('Copy it, and paste it in the ', el('a', { href: F.READER.session, target: '_blank', rel: 'noopener noreferrer' }, 'session of ' + F.READER.name), '. Paste it yourself: that is how it knows that the key is yours.'),
        btn('Copy my key', () => copyImage(png(), setSays, 'Copied. Now paste it in the session.'), 'b'), btn('Copy it as text', () => copyText(Card.CARD + b64url(card.bytes), setSays)), btn('Save the picture', async () => save(await png(), 'my-public-key.png')), k('If the picture does not work, the text does. It is the same key.'))),
        el('div', { class: 'drop', id: 'setup-drop' }, el('h3', {}, 'Then drop the picture that you get back'), k('It is made for this browser alone. You can also paste it, or choose it:'), input), setSays)
}
async function takeSetup(file) {
    say(setSays, 'Reading the picture.')
    try { const kept = await L.readSetup(file, keys.encrypt.privateKey); await K.putSetup(kept); setup = await L.setupFrom(kept); say(setSays, ''); await drawSetup(); drawSend() } catch (e) { say(setSays, e.message, true) }
}

// ---------- 2. the pictures ----------
const picSays = el('p', { class: 'say', role: 'status' })
const pictureOf = x => { const img = el('img', { src: `pictures/${x.file}`, alt: '', width: 1080, draggable: 'false' })
    const front = async () => { await img.decode(); const c = el('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; c.getContext('2d').drawImage(img, 0, 0); return new Promise(ok => c.toBlob(ok, 'image/png')) }, sign = el('span', { class: 'tip', 'aria-hidden': 'true' }, 'Click to copy'); let back
    const copy = async () => { const ok = await copyImage(front(), picSays, 'Copied. Now paste it in a new chat.'); clearTimeout(back); press.classList.toggle('done', ok); sign.textContent = ok ? '✓ Copied. Paste it in a new chat' : 'Not copied. Press Save the file'; back = setTimeout(() => { press.classList.remove('done'); sign.textContent = 'Click to copy' }, 4000) }
    const press = el('button', { type: 'button', class: 'pic', 'aria-label': `Copy the picture ${x.name}. Its words are in the file.`, onclick: copy }, img, sign)
    return el('section', { 'aria-label': x.name }, el('h3', {}, x.name), p(x.about), el('div', { class: 'two' }, el('div', { class: 'im' }, press), el('div', {}, btn('Copy the picture', copy, 'b'), el('a', { class: 'b2', href: `pictures/${x.file}`, download: x.file }, 'Save the file'),
        k('Click on the picture to copy it, then paste it in a new chat. Only the front arrives, and it has all the steps. The saved file keeps what is inside too: put it in with the + of the app. Dragging it from this page into a chat does not work.'), p(el('b', {}, 'Say with it:')), el('blockquote', {}, x.say), btn('Copy the sentence', () => copyText(x.say, picSays)), k('SHA-256 ', el('code', {}, x.sha256.slice(0, 12)), '...')))) }

// ---------- 3. the sheet ----------
const formSays = el('p', { class: 'say', role: 'status' }), form = el('div'), fileList = el('ul', { 'aria-label': 'Your files' })
const field = (id, label, node) => { node.id = id; node.value = D[id]; node.addEventListener('input', () => { D[id] = node.value; changed(); later() }); return el('div', {}, el('label', { for: id }, label), node) }
const choose = l => el('select', {}, l.map(x => el('option', { value: x.id ?? x }, x.name ?? x)))
const changed = () => { if (!checkBox.hidden) { checkBox.hidden = true; toCheck.hidden = false } }
function drawForm() {
    fill(form, el('div', { class: 'f' }, field('picture', 'Picture', choose(F.PICTURES)), field('app', 'Agent or app', el('input', { autocomplete: 'off', maxlength: F.MOST.app, placeholder: 'ChatGPT, Claude, Devin ...' })), field('device', 'On', choose(F.DEVICES)), field('how', 'How it went in', choose(F.WAYS)), field('model', 'Model, as the app shows it, if it does', el('input', { autocomplete: 'off', maxlength: F.MOST.model })), field('chat', 'The chat was', choose(F.CHATS))),
        el('label', { class: 'tick' }, el('input', { type: 'checkbox', id: 'switched', checked: D.switched, onchange: e => { D.switched = e.target.checked; changed(); later() } }), 'The model changed during the chat'),
        field('far', 'How far did you get, and where did you stop?', el('input', { autocomplete: 'off', maxlength: F.MOST.far })), field('own', 'Did you understand it? Say in your own words what you got.', el('textarea', { maxlength: F.MOST.own })), field('change', 'What would you change in the picture? You can leave this empty.', el('textarea', { maxlength: F.MOST.change })), field('debrief', 'The debrief of the agent', el('textarea', { spellcheck: 'false' })),
        el('div', { class: 'drop', id: 'files-drop' }, el('label', { for: 'files' }, 'Pictures, ZIPs and other files of this try'), el('input', { type: 'file', id: 'files', multiple: true, onchange: e => { const l = [...e.target.files]; e.target.value = ''; take(l) } }), k(`Drop them here, paste them, or choose them. Up to ${F.MOST.files}, each up to ${kb(F.MOST.file)}. A picture is made smaller when it has to be.`), fileList))
    drawFiles()
}
function drawFiles() {
    fill(fileList, ...D.files.map(f => el('li', {}, p(el('b', {}, f.name), `, ${kb(f.bytes.length)}. `, f.closed ? 'It lands closed.' : f.type.startsWith('image/') ? 'Drawn again, so what a phone writes into it is gone.' : 'Text. We look through it before it goes.'),
        f.closed && el('label', { class: 'tick' }, el('input', { type: 'checkbox', checked: f.look, onchange: e => { f.look = e.target.checked; changed(); keep() } }), 'Please look inside this'), f.closed && k('The agent asks you first, in its session.'),
        btn(`Take out ${f.name}`, () => { D.files = D.files.filter(x => x !== f); changed(); keep(); drawFiles(); document.getElementById('files').focus() }))))
}
const TEXT = /\.(txt|md|markdown|csv|log|json|ya?ml|html?|xml|js|mjs|ts|py|css)$/i
async function redraw(file) {
    const map = await createImageBitmap(file), out = (k, type, q) => { const c = el('canvas'); c.width = Math.max(1, Math.round(map.width * k)); c.height = Math.max(1, Math.round(map.height * k)); const x = c.getContext('2d'); if (type === 'image/jpeg') { x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height) } x.imageSmoothingQuality = 'high'; x.drawImage(map, 0, 0, c.width, c.height); return new Promise(ok => c.toBlob(ok, type, q)) }
    const small = async b => b && b.size <= F.MOST.file ? { type: b.type, bytes: new Uint8Array(await b.arrayBuffer()) } : null
    try {
        if (map.width * map.height > 80e6) throw new Error('big')
        let r = await small(await out(1, 'image/png')); for (const k of [1, .75, .5, .35, .2]) r ??= await small(await out(k, 'image/jpeg', .88))
        if (!r) throw new Error('big'); return r
    } finally { map.close() }
}
let taking = Promise.resolve()
const take = files => taking = taking.then(async () => { for (const f of files) await takeOne(f).catch(() => say(formSays, `${P.cleanName(f.name)} could not be read.`, true)); changed(); drawFiles(); await keep() })
async function takeOne(file, whole = null) {
    if (D.out) return say(formSays, 'This try is on its way. Send the rest of it first, or stop it.', true)
    if (D.files.length >= F.MOST.files) return say(formSays, `${F.MOST.files} files go with one try. Send this one, and then write the next.`, true)
    const name = P.cleanName(file.name), raster = /^image\/(png|jpeg|webp|gif)$/.test(file.type); let f = null
    const large = () => say(formSays, `${name} is ${kb(file.size)}, and the most is ${kb(F.MOST.file)}. It was not added. Give it to ${F.READER.name} in its session.`, true)
    if (raster) {
        const inside = file.size <= 40e6 && hasZip(new Uint8Array(await file.arrayBuffer()))
        if (inside && whole === null) return askInside(file, name)
        if (!inside || whole === false) { const r = await redraw(file); f = { ...r, name: r.type === file.type ? name : name.replace(/\.[^.]*$/, '') + (r.type === 'image/png' ? '.png' : '.jpg') } }
    }
    if (!f) {
        if (file.size > F.MOST.file) return large(); if (!file.size) return say(formSays, `${name} is empty.`, true)
        const bytes = new Uint8Array(await file.arrayBuffer()); let text = null
        if (!raster && (file.type.startsWith('text/') || TEXT.test(name))) try { text = new TextDecoder('utf-8', { fatal: true }).decode(bytes); if (/\0/.test(text)) text = null } catch { /* no text */ }
        f = text !== null ? { name, type: /\.(md|markdown)$/i.test(name) ? 'text/markdown' : /\.json$/i.test(name) ? 'application/json' : 'text/plain', bytes } : { name, type: raster ? file.type : hasZip(bytes) ? 'application/zip' : 'application/octet-stream', bytes, closed: true, look: false }
        if (f.closed && !E_IMAGES.has(f.type)) f.type = 'application/octet-stream'
    }
    D.files.push({ id: P.newId(), ...f, sha256: await P.sha256(f.bytes) }); say(formSays, `${f.name} is added.`)
}
const E_IMAGES = new Set(['image/png', 'image/jpeg', 'image/webp', 'application/zip', 'application/octet-stream'])
/** A picture with files behind it, such as a licence that an agent made. */
function askInside(file, name) { const li = el('li', {}, p(el('b', {}, name), ' has files inside it. How shall it go?'), btn('As it is, with its files', () => { li.remove(); takeOne(file, true).then(() => { changed(); drawFiles(); keep() }) }), btn('Only the front', () => { li.remove(); takeOne(file, false).then(() => { changed(); drawFiles(); keep() }) })); queueMicrotask(() => setTimeout(() => { fileList.append(li); li.querySelector('button').focus() })) }

// ---------- 4. read it before it goes ----------
const checkBox = el('section', { hidden: true, 'aria-label': 'Read it before it goes' }), sendSays = el('p', { class: 'say', role: 'status' }), sendBox = el('div'), fine = new Set(); let read = false
const texts = () => [['app', 'Agent or app'], ['model', 'Model'], ['far', 'How far'], ['own', 'Your own words'], ['change', 'What you would change'], ['debrief', 'The debrief']].map(([id, label]) => ({ id, label, text: D[id], set: t => { D[id] = t; document.getElementById(id).value = t } }))
    .concat(D.files.filter(f => !f.closed && !f.type.startsWith('image/')).map(f => ({ id: f.id, label: f.name, text: new TextDecoder().decode(f.bytes), set: async t => { const bytes = new TextEncoder().encode(t), n = { ...f, id: P.newId(), bytes, sha256: await P.sha256(bytes) }; D.files = D.files.map(x => x.id === f.id ? n : x); drawFiles() } })),
        D.files.map(f => ({ id: 'name ' + f.id, label: 'The name of a file', text: f.name, set: t => { f.name = P.cleanName(t.replace('[taken out]', 'taken-out')); drawFiles() } })).filter(x => look(x.text).length)).filter(x => x.text)
const toCheck = btn('Read it before it goes', () => { if (!anything()) return say(sendSays, 'There is nothing in the sheet yet.', true); if (new TextEncoder().encode(D.debrief).length > F.MOST.file) return say(sendSays, `The debrief is longer than ${kb(F.MOST.file)}. Cut it, please.`, true); if (record([...D.files, debriefFile('0'.repeat(32))]).length > 19_000) return say(sendSays, 'Your own words are too long for one message. Make them shorter, or put a part in a text file.', true); say(sendSays, ''); read = false; checkBox.hidden = false; toCheck.hidden = true; drawCheck(); checkBox.querySelector('h3').focus() }, 'b')
function drawCheck() {
    const found = []
    const views = texts().map(x => { const l = look(x.text), box = el('div', { class: 'text', tabindex: 0, role: 'region', 'aria-label': x.label }); let at = 0
        for (const f of l) { const words = x.text.slice(f.at, f.end), ok = fine.has(words); box.append(x.text.slice(at, f.at), ok ? words : el('mark', { class: f.key ? 'key' : null }, words)); at = f.end; if (!ok) found.push({ ...f, x, words }) }
        box.append(x.text.slice(at)); return [el('p', {}, el('b', {}, x.label)), box] })
    const stop = found.some(f => f.key), pictures = D.files.filter(f => f.type.startsWith('image/') && !f.closed), closed = D.files.filter(f => f.closed)
    const shown = pictures.map(f => { const u = URL.createObjectURL(new Blob([f.bytes], { type: f.type })); return el('img', { class: 'own', src: u, alt: `Your picture ${f.name}`, onload: () => URL.revokeObjectURL(u) }) })
    const tick = el('input', { type: 'checkbox', id: 'read', checked: read, onchange: e => { read = e.target.checked; drawSend() } })
    fill(checkBox, el('h3', { tabindex: -1 }, 'Read it before it goes'), p('This was written by an agent that may have read your mail and your files. Read it before you send it.'),
        found.length ? el('ul', { 'aria-label': 'What we marked' }, found.slice(0, 60).map(f => el('li', {}, p('This looks like ', el('b', {}, f.what), ': ', el('code', {}, f.words.length > 60 ? f.words.slice(0, 40) + ' ... ' + f.words.slice(-10) : f.words)), btn('Take it out', async () => { await f.x.set(f.x.text.slice(0, f.at) + '[taken out]' + f.x.text.slice(f.end)); read = false; await keep(); drawCheck(); focusNext() }), btn(f.key ? 'It is no key' : 'Leave it in', () => { fine.add(f.words); drawCheck(); focusNext() })))) : p('We marked nothing.'),
        k('We find some of these things, and not all. We can not find a name, and we do not look inside a ZIP or a picture.'), views, shown.length ? [el('p', {}, el('b', {}, 'Your pictures'), '. Is there a name, an address bar or a mail in them?'), shown] : null, closed.length ? p(el('b', {}, 'These land closed: '), closed.map(f => f.name).join(', '), '.') : null,
        el('label', { class: 'tick' }, tick, 'I have read it'), sendBox)
    checkBox.dataset.stop = stop; drawSend()
}
const focusNext = () => (checkBox.querySelector('li button') ?? document.getElementById('read')).focus()

// ---------- 5. on its way ----------
const debriefFile = id => ({ id, name: 'debrief.md', type: 'text/markdown', bytes: new TextEncoder().encode(D.debrief), sha256: '0'.repeat(64) }), all = () => [...D.debrief.trim() ? [debriefFile(D.out.debrief)] : [], ...D.files]
const record = files => P.recordText({ ...D, id: D.out?.id ?? '0'.repeat(32), at: D.out?.at ?? Date.now(), picture: { id: D.picture, sha256: F.PICTURES.find(x => x.id === D.picture).sha256 } }, files)
function drawSend() {
    if (D.out) { const n = all().length + 1, done = D.out.done.length; checkBox.hidden = false; toCheck.hidden = true
        fill(checkBox, el('h3', { tabindex: -1 }, sending ? 'On its way' : 'Not all of it is there yet'), p(`${done} of ${n}`), el('progress', { max: n, value: done, 'aria-label': 'How much is there' }), sending ? null : [btn('Send the rest', post, 'b', { disabled: !setup }), btn('Stop this one', () => { D.out = null; fine.clear(); for (const f of D.files) f.id = P.newId(); checkBox.hidden = true; toCheck.hidden = false; drawFiles(); keep(); lock(); say(sendSays, 'Stopped. What is there already is not read, because the record comes last.') })]); return lock() }
    const stop = checkBox.dataset.stop === 'true'
    fill(sendBox, stop ? el('p', { class: 'stop' }, 'Something looks like a key. Take it out, or say that it is none.') : null, setup ? '' : k('To send, set up this browser first: at the top of this page.'), btn('Send', start, 'b', { id: 'send', disabled: !setup || !read || stop }), btn('Keep a copy: a plain ZIP on this device', copyAll))
}
const lock = () => { for (const x of form.querySelectorAll('input,select,textarea,button')) x.disabled = !!D.out }
async function start() { D.out = { id: P.newId(), at: Date.now(), debrief: P.newId(), done: [] }; await keep(); await post() }
async function post() {
    if (sending) return; sending = true; say(sendSays, ''); drawSend()
    try {
        const files = all(), t = { id: D.out.id, at: D.out.at, app: D.app }
        for (const f of files) f.sha256 = await P.sha256(f.bytes)
        const one = async (id, text, file) => { if (D.out.done.includes(id)) return; await L.add({ setup, sign: keys.sign, id, at: D.out.at, text, file }); D.out.done.push(id); await keep(); drawSend(); await L.pause() }
        for (const f of files) await one(f.id, P.fileText(t.id, f), f)
        await one(t.id, record(files), null)
        const n = t.id.slice(0, 6); list = [{ n, at: t.at, app: t.app, picture: F.PICTURES.find(x => x.id === D.picture).name, files: files.length }, ...list]; await K.setSent(list)
        D = { ...EMPTY(), picture: D.picture, device: D.device }; fine.clear(); await K.dropDraft(); drawUntil(); sending = false; checkBox.hidden = true; toCheck.hidden = false; drawForm(); drawList()
        sendSays.className = 'ok'; sendSays.replaceChildren(el('b', {}, `Sent. Its number is ${n}. `), 'The server has all of it. If it was read, the reader tells you in its session.'); sendSays.after(tell(n))
    } catch (e) { sending = false; drawSend(); say(sendSays, `${e.message} What you wrote is still here.`, true); checkBox.querySelector('button')?.focus() }
}
const tell = n => { document.getElementById('tell')?.remove(); return el('p', { id: 'tell' }, btn('Copy a word for the reader', () => copyText(`I sent the try ${n}. Please look in the lane.`, listSays))) }
function sheet() { const pic = F.PICTURES.find(x => x.id === D.picture); return ['# A try of a RiskMandate picture', '', `- Written: ${new Date().toISOString().slice(0, 16)}Z`, `- Picture: ${pic.name} (${pic.sha256.slice(0, 12)})`, `- Agent or app: ${D.app}`, `- Model: ${D.model}${D.switched ? ' (it changed during the chat)' : ''}`, `- The chat was: ${D.chat}`, `- On: ${D.device}`, `- It went in: ${D.how}`, `- How far: ${D.far}`, '', '## In my own words', '', D.own, '', '## What I would change in the picture', '', D.change, '', '## Files', '', ...D.files.length ? D.files.map(f => `- ${f.name}`) : ['none'], ''].join('\n') }
function copyAll() { const seen = new Set(['sheet.md', 'debrief.md']), l = [['sheet.md', new TextEncoder().encode(sheet())], ['debrief.md', new TextEncoder().encode(D.debrief)]]; for (const f of D.files) { let n = f.name; for (let i = 2; seen.has(n); i++) n = `${i}-${f.name}`; seen.add(n); l.push([n, f.bytes]) } save(zip(l), `try-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}.zip`); say(sendSays, 'Saved in your downloads. It is not encrypted there.') }

// ---------- 6. the list, and forgetting ----------
const listBox = el('ul', { 'aria-label': 'What this browser sent' }), listSays = el('p', { class: 'say', role: 'status' })
function drawList() { fill(listBox, ...list.length ? list.map(x => el('li', {}, p(el('b', {}, x.n), `, ${new Date(x.at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}. ${x.picture}${x.app ? ', in ' + x.app : ''}. ${x.files} ${x.files === 1 ? 'file' : 'files'}. The server has it.`), btn(`Take ${x.n} off the list`, () => { list = list.filter(y => y !== x); K.setSent(list); drawList() }))) : [el('li', {}, 'Nothing yet.')]) }
const forgetBox = el('div'), drawForget = sure => fill(forgetBox, sure ? p('This deletes your key, the set-up, what you are writing, and the list. What you sent stays with the reader.') : '', sure ? [btn('Yes, forget everything', async () => { try { clearTimeout(soon); await K.forget(); location.reload() } catch (e) { say(listSays, e.message, true) } }, 'b'), btn('No', () => { drawForget(false); forgetBox.querySelector('button').focus() })] : btn('Forget everything here', () => { drawForget(true); forgetBox.querySelector('button').focus() }))

// ---------- the page ----------
const over = (id, on) => document.getElementById(id)?.classList.toggle('over', on), zone = e => !setup && keys && !keys.over && e.target.closest?.('#setup-drop') ? 'setup' : 'files'
addEventListener('dragover', e => { if ([...e.dataTransfer.types].includes('Files')) { e.preventDefault(); over('setup-drop', zone(e) === 'setup'); over('files-drop', zone(e) === 'files') } })
addEventListener('dragleave', e => { if (!e.relatedTarget) { over('setup-drop', false); over('files-drop', false) } })
addEventListener('drop', e => { over('setup-drop', false); over('files-drop', false); const l = [...e.dataTransfer.files]; if (!l.length) return; e.preventDefault(); zone(e) === 'setup' ? takeSetup(l[0]) : take(l) })
addEventListener('paste', e => { const l = [...e.clipboardData.files]; if (!l.length) return; e.preventDefault(); const waits = !setup && keys && !keys.over && !document.activeElement?.closest?.('#sheet'); waits ? takeSetup(l[0]) : take(l) })
addEventListener('beforeunload', e => { if (sending) e.preventDefault() })
const deb = el('blockquote', {}, F.DEBRIEF), debSays = el('p', { class: 'say', role: 'status' })
document.querySelector('main').replaceWith(el('main', {}, el('h1', {}, 'Hand back a try'), p('You try a picture in an agent, and bring back what happened. This browser encrypts it before it goes, and then only ', F.READER.name, ' can open it.'),
    el('p', { class: 'trial' }, el('b', {}, 'This is a trial. '), 'Your key is only in this browser. When the data of this site is cleared, it is gone. Then you make a new one, and give it to the reader again. If the reader loses its own key, it can not open what it has not read yet. So keep a copy of a try that matters to you.'),
    el('h2', {}, 'Set up this browser, once'), setBox, el('h2', {}, '1. Take a picture, and give it to an agent'), F.PICTURES.filter(x => !x.old).map(pictureOf), picSays, el('h2', {}, '2. At the end, ask for the debrief'), el('section', { 'aria-label': 'The question for the debrief' }, p('Paste this in the same chat.'), deb, btn('Copy the question', () => copyText(F.DEBRIEF, debSays), 'b'), debSays),
    el('h2', {}, '3. Hand it back'), el('section', { id: 'sheet', 'aria-label': 'The sheet' }, until, form, formSays), el('p', {}, toCheck), checkBox, sendSays,
    el('h2', {}, 'What this browser sent'), el('section', { 'aria-label': 'The list' }, k('Only the number, the time, the app and how many files. Your words are not kept here after they went.'), listBox, listSays, forgetBox), el('footer', { class: 'k' }, p(`This is ${F.VERSION}. It counts nobody. It calls one address only, and only when you send. Pictures and words CC BY 4.0, code Apache 2.0.`))))
drawUntil(); drawForm(); drawList(); drawForget(false); if (D.out) drawSend(); await drawSetup(); document.documentElement.dataset.ready = 'yes'
