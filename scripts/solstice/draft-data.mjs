/**
 * Read the legacy ACTS initializer as data. Accept plain object and array
 * literals, strings, numbers, booleans, null, and Object.freeze wrappers.
 * The rest of the proposal module is not loaded or executed.
 */
export function readDraftActs(source) {
  const declarations = [...source.matchAll(/^export const ACTS[ \t]*=/gm)]
  if (declarations.length !== 1) return { errorLine: 1 }
  let at = declarations[0].index + declarations[0][0].length
  const whitespace = /(?:\s+|\/\/[^\r\n]*|\/\*[\s\S]*?\*\/)*/y
  const string = /"(?:\\[^\r\n]|[^"\\\r\n])*"|'(?:\\[^\r\n]|[^'\\\r\n])*'/y
  const identifier = /[A-Za-z_$][\w$]*/y
  const scalar = /(?:true|false|null|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?)(?![\w$])/y
  const freeze = /Object\.freeze\s*\(/y

  function take(pattern) {
    whitespace.lastIndex = at
    at += whitespace.exec(source)[0].length
    pattern.lastIndex = at
    const match = pattern.exec(source)
    if (!match) return null
    at += match[0].length
    return match[0]
  }

  function required(pattern) {
    const token = take(pattern)
    if (token === null) throw new Error()
    return token
  }

  function decode(token) {
    if (token.startsWith('"')) return JSON.parse(token)
    const content = token.slice(1, -1).replace(/\\'|\\.|"/g, (part) => {
      if (part === "\\'") return "'"
      return part === '"' ? '\\"' : part
    })
    return JSON.parse(`"${content}"`)
  }

  function value(depth) {
    if (depth > 50) throw new Error()
    if (take(freeze)) {
      const wrapped = value(depth + 1)
      required(/\)/y)
      return wrapped
    }
    if (take(/\{/y)) {
      const object = Object.create(null)
      while (!take(/\}/y)) {
        const keyToken = take(string)
        const key = keyToken === null ? required(identifier) : decode(keyToken)
        if (Object.hasOwn(object, key)) throw new Error()
        required(/:/y)
        object[key] = value(depth + 1)
        if (!take(/,/y)) {
          required(/\}/y)
          break
        }
      }
      return object
    }
    if (take(/\[/y)) {
      const array = []
      while (!take(/\]/y)) {
        array.push(value(depth + 1))
        if (!take(/,/y)) {
          required(/\]/y)
          break
        }
      }
      return array
    }
    const token = take(string)
    return token === null ? JSON.parse(required(scalar)) : decode(token)
  }

  try {
    const acts = value(0)
    const end = at
    if (take(/;/y) || at === source.length) return { acts }
    // Allow semicolon-free declarations but not a continuation of the initializer.
    if (/[\r\n]/.test(source.slice(end, at)) && take(/(?:export|const|let|function)\b/y)) return { acts }
    throw new Error()
  } catch {
    return { errorLine: source.slice(0, at).split(/\r\n|\n|\r/).length }
  }
}
