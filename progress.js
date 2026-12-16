// The v1 export format is also the data exchanged with Supabase.
const Progress = (() => {
  const blank = () => ({version:1,current:0,done:{},marks:{},audit:{},notes:[],custom:[],dates:[]})
  const week = n => Number.isInteger(n) && n >= 0 && n < 12
  const item = a => a && week(a.w) && typeof a.id === 'string' && /^u\d+$/.test(a.id)
  const distinct = list => Array.isArray(list) && list.every(item) && new Set(list.map(a => a.id)).size === list.length
  const flags = (v, pattern) => v && Object.getPrototypeOf(v) === Object.prototype &&
    Object.entries(v).every(([k,b]) => pattern.test(k) && typeof b === 'boolean')
  function valid(s) {
    return !!s && s.version === 1 && week(s.current) &&
      flags(s.done,/^(\d+-\d+|u\d+)$/) && flags(s.marks,/^(\d+-\d+|u\d+)$/) &&
      flags(s.audit,/^[ws]\d+-\d+$/) &&
      distinct(s.notes) && s.notes.every(a => ['成果','问题','复盘'].includes(a.kind) &&
        [a.title,a.body,a.ref,a.date].every(t => typeof t === 'string')) &&
      distinct(s.custom) && s.custom.every(a => Array.isArray(a.t) && typeof a.t[0] === 'string' &&
        Number.isInteger(a.t[1]) && typeof a.t[2] === 'string') &&
      (s.dates === undefined || Array.isArray(s.dates) && s.dates.every(t => typeof t === 'string'))
  }
  // JSONB may reorder object keys.
  function same(a,b) {
    if (a === b) return true
    if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false
    const keys = Object.keys(a)
    return keys.length === Object.keys(b).length && keys.every(k => Object.hasOwn(b,k) && same(a[k],b[k]))
  }
  const uid = () => 'u' + Date.now() + String(crypto.getRandomValues(new Uint32Array(1))[0]).padStart(10,'0')

  // Apply only local changes since the common snapshot. Preserve either side of
  // an edit/delete race, and both versions of concurrent text edits.
  function merge(base,local,remote) {
    const result = blank()
    result.current = local.current !== base.current ? local.current : remote.current
    for (const k of ['done','marks','audit']) {
      for (const id of new Set([...Object.keys(local[k]),...Object.keys(remote[k])])) {
        if (!!local[k][id] !== !!base[k][id] ? local[k][id] : remote[k][id]) result[k][id] = true
      }
    }
    for (const k of ['notes','custom']) {
      const [before,left,right] = [base,local,remote].map(s => new Map(s[k].map(a => [a.id,a])))
      for (const id of new Set([...left.keys(),...right.keys()])) {
        const b = before.get(id), l = left.get(id), r = right.get(id)
        if (!same(l,b) && !same(r,b) && !same(l,r) && l && r) {
          const copy = {...l,id:uid()}
          if (k === 'notes') copy.title = '【冲突副本】' + copy.title
          else copy.t = ['【冲突副本】' + l.t[0], ...l.t.slice(1)]
          result[k].push(copy)
        }
        const chosen = same(l,b) ? r : same(r,b) ? l : r || l
        if (chosen) result[k].push(chosen)
      }
    }
    const custom = new Set(result.custom.map(a => a.id))
    for (const k of ['done','marks']) {
      for (const id in result[k]) if (id.startsWith('u') && !custom.has(id)) delete result[k][id]
    }
    result.dates = [...new Set([...(local.dates || []),...(remote.dates || [])])]
    return result
  }
  return {blank,valid,same,uid,merge}
})()
if (typeof module !== 'undefined') module.exports = Progress
