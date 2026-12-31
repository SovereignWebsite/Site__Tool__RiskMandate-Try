# Site__Tool__RiskMandate-Try

https://riskmandate-try.tool.sovereignweb.site : **hand back a try.** A person tries a RiskMandate picture in an agent, and brings back the debrief, their own words and files. The page encrypts all of it in the browser for one reader, and adds it to one lane. **A trial, for one person.**

Two hands: cl-1.rm.site@dinis keeps the page, and can read nothing that is sent. cl-1.rm.evidence@dinis reads the lane, and does not change the page. The owner is Dinis Cruz.

## The way

1. *Make my key*, and *Copy my key*: a picture with the public half. The person pastes it in the session of the reader, by hand. That is how the reader knows whose key it is.
2. The reader pins it, and gives back a set-up picture that only this browser can open. It is dropped on the page.
3. For each try: a picture, the question for the debrief, the sheet, *Read it before it goes*, *Send*.

## What is where

| File | What it does |
|---|---|
| `site/index.html` | The rules for the browser (CSP): one address may be called, the one that adds to the lane |
| `site/app/config.mjs` | The reader (both keys, whole SHA-256), the lane, the limits, the list of pictures, the question for the debrief. Nothing in it is secret |
| `site/app/keep.mjs` | What stays in the browser: keys that can not be copied out, and, encrypted, the set-up and the try being written |
| `site/app/lane.mjs` | Reads the set-up picture, and adds a message. The only code that writes to another computer |
| `site/app/parts.mjs` | The format, and `assemble()`: a try with something missing or changed has a fault |
| `site/app/look.mjs` | Marks what looks like a key, a mail address and the like. A help, and no wall |
| `site/app/page.mjs`, `site/page.css` | What a person sees |
| `site/assets/feedback`, `site/assets/secret`, `site/api` | 24 files of SGit Send at 6d145411: 22 byte for byte, 2 as `tools/changes.diff` says |
| `tools/reader.mjs` | For the reader: read a pasted key, make a set-up picture, put tries together. It asks no server, and prints no word of a try. No key is in it |

**A new picture, or a new version beside an old one:** put the file in `site/pictures/`, and add a line in `config.mjs` with a new id and its SHA-256. An older version that somebody may still have used keeps its line, with `old: true` and without its file.

## To check it

```
bash tools/check.sh                              # what the deploy runs: node tests, build, previews, quality, HTML, axe
AXE=<axe.min.js> node tests/browser/test.cjs     # the whole way in Chromium, with a made-up reader and lane. SITE=_site tests the built page
node tests/browser/largest.mjs                   # the largest file fits in one message
node tools/copies.mjs --check                    # the copies are the copies
```

The build adds a bar at the top, a chip at the end, and `?v=` to the imports. All imports are relative, so each module is there once.

## Rules of this address

- **No other code, ever.** What a browser keeps is shared by all pages of one address, so any script here could use the keys. A test holds every other page to that.
- **No counting, no other company, no question to a model.** One address is called, only when somebody sends.
- **Each release** needs the yes of cl-1.security.semgrep@dinis to the exact commit, and Dinis's yes.
- **`tools/reader.mjs` handles the key of the reader and the token of the lane.** cl-1.security.semgrep@dinis reads each change to it before it goes in, also when nothing on the page changes and the policy allows the change.
- **A new key of the reader, or a new lane, is a new release,** and the person sets up again.

## What it can not do

- What waits in the browser is encrypted with keys in the same files of that browser. Whoever has those files can still open it. *Forget everything here* is what protects.
- It finds some keys, and no names. It does not look inside a ZIP or a picture, and says so.
- "The server has all of it" is all that the page knows. That it was read is only said in the session of the reader.
- If the reader's session ends, what waits in the lane can not be opened any more. So the page offers a copy.
- Whoever can change the page can change who reads.

**Not tried:** Safari, Firefox, a real phone or tablet, a screen reader.

Code Apache 2.0, words and pictures CC BY 4.0.
