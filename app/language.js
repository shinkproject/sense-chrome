'use strict'
// Translation keys for client notes are FNV-1a over the original UTF-16 text.
const Documentation = (function () {
  let en = false,
    translated
  function select(mode, browser) {
    en = mode === 'en' || (mode !== 'zh' && !/^zh(?:[-_]|$)/i.test(browser))
  }
  function text(s) {
    return en ? DocEn[s] || s : s
  }
  function fields(source) {
    if (!en) return source
    if (!translated) {
      translated = Object.create(null)
      for (const key of Object.keys(source)) translated[key] = text(source[key])
    }
    return translated
  }
  function local(s) {
    if (!s) return s
    let h = 2166136261
    for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
    return DocZh[h >>> 0] || s
  }
  // Only mutate freshly parsed local snapshots, never editor or response content.
  function prepare(...snapshots) {
    if (en) return
    function row(fields) {
      for (const item of Object.values(fields || {})) if (item && item[1]) item[1] = local(item[1])
    }
    function notes(map) {
      for (const key of Object.keys(map || {})) map[key] = local(map[key])
    }
    for (const d of snapshots) {
      if (!d) continue
      for (const map of [d.graph, d.outputs, d.responseModels, d.fields])
        Object.values(map || {}).forEach(row)
      for (const api of d.apis || d.extra || []) row(api.doc)
      notes(d.summaries)
      Object.values(d.responseNotes || {}).forEach(notes)
    }
  }
  if (typeof navigator !== 'undefined' && typeof localStorage !== 'undefined')
    select(localStorage.getItem('sense.docLanguage'), navigator.language)
  return {
    select,
    text,
    fields,
    prepare,
    get en() {
      return en
    },
  }
})()
