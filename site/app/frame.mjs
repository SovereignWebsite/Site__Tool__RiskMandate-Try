// frame.mjs: imported first. The page is empty until this has run, and inside a frame it stays empty: by throwing it stops every module after it. A static host can not
// send the header that would forbid a frame. Apache 2.0.
if (window.top !== window || (location.ancestorOrigins?.length ?? 0) > 0) { document.documentElement.replaceChildren(); throw new Error('This page does nothing inside a frame.') }
