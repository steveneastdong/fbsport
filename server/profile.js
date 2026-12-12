import { createHash, randomUUID } from 'node:crypto'
import { readFileSync, writeFileSync, renameSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const allowed = {
  lang: ['en','zh','zh-Hant','vi'],
  format: ['eu','hk','my','id','us'],
  dark: [true,false],
}
const validId = n => Number.isSafeInteger(n) && n > 0

// Local-only state. Never send the session key, the token or changes to FB.
export function createProfile(origin, token, directory = tmpdir()) {
  const scope = createHash('sha256').update(JSON.stringify([origin, token])).digest('hex')
  const path = join(directory, 'sport-h5-' + scope + '.json')
  let state
  return (patch, invalid) => {
    if (!state) {
      try {
        state = JSON.parse(readFileSync(path, 'utf8'))
      } catch (e) {
        if (e.code !== 'ENOENT') throw e
        state = { favorites:[], revision:0 }
      }
    }
    if (patch === undefined) return state
    if (!patch || typeof patch !== 'object' || Array.isArray(patch)) invalid()
    const next = {...state}
    for (const [field,value] of Object.entries(patch)) {
      if (field === 'favorites') {
        if (!Array.isArray(value) || value.length > 1000) invalid()
        const ids = new Set(next.favorites)
        for (const change of value) {
          if (!validId(change?.id) || typeof change.on !== 'boolean') invalid()
          if (change.on) ids.add(change.id)
          else ids.delete(change.id)
        }
        if (ids.size > 1000) invalid()
        next.favorites = [...ids]
      } else {
        if (!Object.hasOwn(allowed,field) || !allowed[field].includes(value)) invalid()
        next[field] = value
      }
    }
    next.revision++
    const temporary = path + '.' + randomUUID()
    writeFileSync(temporary, JSON.stringify(next), {mode:0o600, flag:'wx'})
    renameSync(temporary, path)
    state = next
    return state
  }
}
