import { isObject } from '@my_vue/shared'
import { mutableHandlers } from './baseHandler'
import { ReactiveFlags } from './constants'

const reactiveMap = new WeakMap()

function createReactive (target: any) {
  if (!isObject(target)) {
    console.warn(`my_vue: ${target} is not an object`)
    return target
  }

  // 已经变成响应式对象了，就无需重新代理
  if (target[ReactiveFlags.IS_REACTIVE]) return target

  // 防止同一个对象多次代理
  const exitProxy = reactiveMap.get(target)
  if (exitProxy) return exitProxy

  const proxy = new Proxy(target, mutableHandlers)
  reactiveMap.set(target, proxy)
  return proxy
}

export function reactive (target: any) {
  return createReactive(target)
}

export function toReactive (value: any) {
  return isObject(value) ? reactive(value) : value
}

export function isReactive (value: any) {
  return !!(value && value[ReactiveFlags.IS_REACTIVE])
}
