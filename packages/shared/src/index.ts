const hasOwnProperty = Object.prototype.hasOwnProperty
export const hasOwn = (value: any, key: PropertyKey) =>
  hasOwnProperty.call(value, key)

export * from './is'
export * from './shapeFlags'
export * from './patchFlags'
