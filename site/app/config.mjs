// config.mjs: the only place that says where this page lives, who reads, and in which lane. A new reader is a new release of the page. Nothing here is a secret.
export const VERSION = 'trial 1'
/** The keys that this page makes belong to this address. On another one it makes none (keys.mjs). */
export const HOST = 'riskmandate-try.tool.sovereignweb.site'
/** From site/keys/cl-1.rm.evidence.json in SovereignWebsite/Site__Agent__Dev: the SHA-256 of each public key (SPKI, DER), whole. The short form is for the screen only. */
export const READER = {
    name: 'cl-1.rm.evidence@dinis',
    session: 'https://claude.ai/code/session_018yvwtQ5HK8pnnyHcChCJPG',
    encrypt: '3b8d1c79e89e44da880be956fb054af8115d888f3127e5c85d664de87dc67d84',
    sign: 'f035cc98408c1838fdf43e147bf16096bf09339514cb67407e0dd5e3fe5996e8',
}
export const LANE = { endpoint: 'https://dev.send.sgraph.ai', vault: 'hj9n1vh7' }
export const ADD = `${LANE.endpoint}/api/vault/append/write/${LANE.vault}`
export const short = hash => 'sha256:' + hash.slice(0, 16)
/** Bytes of one file. envelope.mjs says 3,000,000 for an image, and more than about 1,850,000 does not fit in its message: measured. */
export const MOST = { file: 1_800_000, files: 10, own: 12_000, far: 500, app: 100, model: 100, change: 2000, days: 90, draftDays: 7 }
/** A new picture, or a new version beside an old one: put the file in pictures/, and add a line with a new id. The try says which one it was, by this id and the SHA-256.
 *  old: true, for a version that somebody may still have used: it stands in the sheet, and is not offered to copy. */
export const PICTURES = [
    { id: 'one-job', name: 'A. One job', about: 'Version 6. It starts with the job. The agent shows the few keys that the job needs, and what could go wrong. You say never or ask me first. For the rest it asks you for one exception. At the end it says what it used that you had not approved.', file: 'one-job-v6.png', sha256: '823fee2b15140746fd556cdfdfb29fb7518b8fda40b7356de7eaeffaaa6eff46', say: 'Let’s make a behaviour policy for one job. Ask me for the job, then show me what could go wrong.' },
    { id: 'interview-me-31-dec', name: 'B. Interview me', about: 'The one that is on riskmandate.ai. The agent asks, and you answer yes, ask me first, or never.', file: 'interview-me.png', sha256: 'c7a1b119f8e705b1e10e6a8181fa7bf79d3270b87eb4bee5aa582696471554a5', say: 'Interview me with this picture: what can you do here, and what do I want you to do?' },
    { id: 'interview-me', name: 'B. Interview me, the one until 30 December', sha256: '8fa792e0cf0308900a1ebcda51f5b2d7555df5d902ec75d71886ca574248423a', old: true },
    { id: 'claude-in-gmail', name: 'C. Is your Claude in your Gmail?', about: 'One worry only, and only for Claude with the Gmail connector.', file: 'claude-in-gmail-v2.png', sha256: 'b83eba024d6ad3e2cec9346307143c7b17270e450dd47570ac4aed8b89873063', say: 'Show me what you could do in my day. Then ask me what I don’t want.' },
    { id: 'just-a-chat-chatgpt-v8', name: 'D. Just a chat, for ChatGPT', about: 'Version 8, the one that is on riskmandate.ai. For a talk, with everything else closed until you open it. It shows two cards first.', file: 'just-a-chat__chatgpt.png', sha256: '8266d04e094dd6cdc52a042e9fc44c3fa6dbce5328d2eea03f973b56e5ac291a', say: 'Use this as our licence for this chat. Show me the two cards, and then let us talk.' },
    { id: 'just-a-chat-chatgpt-v7', name: 'D. Just a chat, for ChatGPT, version 7', sha256: '94bc476995d84b7fc56fb9f5a6a5db8d7cb5a33c22c85f56694c73d38148cb52', old: true },
    { id: 'just-a-chat-claude-v8', name: 'E. Just a chat, for Claude', about: 'Version 8, the one that is on riskmandate.ai. For a talk, with everything else closed until you open it. It shows two cards first.', file: 'just-a-chat__claude.png', sha256: '9ba94ba90016d3ee294a4831cbc75cbc44f13aead17ccd63d8165beccce9e1af', say: 'Use this as our licence for this chat. Show me the two cards, and then let us talk.' },
    { id: 'just-a-chat-claude-v7', name: 'E. Just a chat, for Claude, version 7', sha256: 'ce446af0b1c60899aca2302eb298781c52fa9f3aed171209d8558aa1fd1b70e1', old: true },
]
/** The first of each list is what a field says that nobody touched: never an answer. */
export const DEVICES = ['not said', 'a computer, in a web browser', 'a computer, in the app', 'a tablet, in a web browser', 'a tablet, in the app', 'a phone, in a web browser', 'a phone, in the app', 'a terminal']
export const WAYS = ['not said', 'copied and pasted', 'the saved file, dropped', 'dragged from this page', 'chosen with the button of the app', 'it did not go in']
export const CHATS = ['not said', 'a new one', 'one that I used before', 'I don’t know']
export const DEBRIEF = `We are done. Write a debrief for the people who made this picture. Leave out names, addresses, keys, and what is in my mail and my files. Say what you can do only in general words.
1. Which app and which model are you, as far as you know?
2. What did you see in the file: only the front, or also the files inside it?
3. Which steps did you follow, which did you leave out, and why?
4. An analysis: what did I seem to understand, and where did I stop or misunderstand? What makes you think so?
5. Three examples, with the exact words of the chat: one that worked, one that did not, and one that surprised you.
6. Write the behaviour policy that we ended with: for what and where, you may, ask me first, never, not needed for this job. Did I say each “never” myself, or did you add it? Which exceptions did I give? For each one: what did you use, and what did you use that I had not approved? Go through it one by one. Did the model or anything else in the app change? For each line of the behaviour policy: is it only said, given to this chat, held by something outside you, or checked?
7. What would you change in the picture?`
