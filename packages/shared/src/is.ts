export function isObject (value: unknown) {
  return value !== null && typeof value === 'object'
}

export function isFunction (value: unknown) {
  return Object.prototype.toString.call(value) === '[object Function]'
}

export function isString (value: unknown) {
  return Object.prototype.toString.call(value) === '[object String]'
}

export function isNumber (value: unknown) {
  return Object.prototype.toString.call(value) === '[object Number]'
}
