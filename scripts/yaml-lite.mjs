/**
 * Zero-dependency YAML subset parser for projects.yml.
 * Supports nested mappings, block sequences, inline lists, booleans, numbers, and quoted strings.
 */

function stripComment(line) {
  let inSingle = false
  let inDouble = false
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i]
    if (ch === "'" && !inDouble) inSingle = !inSingle
    else if (ch === '"' && !inSingle && line[i - 1] !== '\\') inDouble = !inDouble
    else if (ch === '#' && !inSingle && !inDouble) {
      if (i === 0 || /\s/.test(line[i - 1])) {
        return line.slice(0, i)
      }
    }
  }
  return line
}

export function parseScalar(raw) {
  const s = raw.trim()
  if (s === '' || s === 'null' || s === '~') return null
  if (s === 'true') return true
  if (s === 'false') return false
  if (/^-?\d+(\.\d+)?$/.test(s)) return Number(s)
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    if (s.startsWith('"')) {
      try {
        return JSON.parse(s)
      } catch {
        return s.slice(1, -1)
      }
    }
    return s.slice(1, -1).replace(/''/g, "'")
  }
  if (s.startsWith('[') && s.endsWith(']')) {
    const inner = s.slice(1, -1).trim()
    if (!inner) return []
    const items = []
    let buf = ''
    let inSingle = false
    let inDouble = false
    for (let i = 0; i < inner.length; i += 1) {
      const ch = inner[i]
      if (ch === "'" && !inDouble) inSingle = !inSingle
      else if (ch === '"' && !inSingle && inner[i - 1] !== '\\') inDouble = !inDouble
      else if (ch === ',' && !inSingle && !inDouble) {
        items.push(parseScalar(buf))
        buf = ''
        continue
      }
      buf += ch
    }
    if (buf.trim() !== '') items.push(parseScalar(buf))
    return items
  }
  if (s === '{}') return {}
  return s
}

function splitKeyValue(text) {
  let inSingle = false
  let inDouble = false
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i]
    if (ch === "'" && !inDouble) inSingle = !inSingle
    else if (ch === '"' && !inSingle && text[i - 1] !== '\\') inDouble = !inDouble
    else if (ch === ':' && !inSingle && !inDouble) {
      const next = text[i + 1]
      if (next === undefined || /\s/.test(next)) {
        return [text.slice(0, i).trim(), text.slice(i + 1).trim()]
      }
    }
  }
  return null
}

export function parseYaml(source) {
  const rawLines = String(source || '').split(/\r?\n/)
  const tokens = []
  for (let i = 0; i < rawLines.length; i += 1) {
    const cleaned = stripComment(rawLines[i]).replace(/\s+$/, '')
    if (!cleaned.trim()) continue
    const indent = cleaned.match(/^ */)[0].length
    tokens.push({ indent, text: cleaned.trim(), lineNo: i + 1 })
  }

  let cursor = 0

  function parseNode(minIndent) {
    if (cursor >= tokens.length) return {}
    if (tokens[cursor].text.startsWith('- ') || tokens[cursor].text === '-') {
      return parseList(tokens[cursor].indent)
    }
    return parseMap(minIndent)
  }

  function parseList(listIndent) {
    const result = []
    while (cursor < tokens.length) {
      const tok = tokens[cursor]
      if (tok.indent < listIndent) break
      if (tok.indent > listIndent) break
      if (!tok.text.startsWith('- ') && tok.text !== '-') break

      const afterDash = tok.text === '-' ? '' : tok.text.slice(2).trim()
      cursor += 1

      if (!afterDash) {
        if (cursor < tokens.length && tokens[cursor].indent > listIndent) {
          result.push(parseNode(tokens[cursor].indent))
        } else {
          result.push(null)
        }
        continue
      }

      const kv = splitKeyValue(afterDash)
      if (kv) {
        const [k, v] = kv
        const obj = {}
        const itemIndent = listIndent + 2
        if (v !== '') {
          obj[k] = parseScalar(v)
        } else if (cursor < tokens.length && tokens[cursor].indent > listIndent) {
          obj[k] = parseNode(tokens[cursor].indent)
        } else {
          obj[k] = null
        }

        while (cursor < tokens.length && tokens[cursor].indent >= itemIndent) {
          const nextTok = tokens[cursor]
          if (nextTok.text.startsWith('- ') && nextTok.indent === listIndent) break
          const nextKv = splitKeyValue(nextTok.text)
          if (!nextKv) break
          const [nk, nv] = nextKv
          cursor += 1
          if (nv !== '') {
            obj[nk] = parseScalar(nv)
          } else if (cursor < tokens.length && tokens[cursor].indent > nextTok.indent) {
            obj[nk] = parseNode(tokens[cursor].indent)
          } else {
            obj[nk] = null
          }
        }
        result.push(obj)
      } else {
        result.push(parseScalar(afterDash))
      }
    }
    return result
  }

  function parseMap(mapIndent) {
    const result = {}
    while (cursor < tokens.length) {
      const tok = tokens[cursor]
      if (tok.indent < mapIndent) break
      if (tok.text.startsWith('- ') || tok.text === '-') break
      const kv = splitKeyValue(tok.text)
      if (!kv) {
        cursor += 1
        continue
      }
      const [k, v] = kv
      cursor += 1
      if (v !== '') {
        result[k] = parseScalar(v)
      } else if (cursor < tokens.length && tokens[cursor].indent > tok.indent) {
        result[k] = parseNode(tokens[cursor].indent)
      } else {
        result[k] = null
      }
    }
    return result
  }

  return parseNode(0)
}
