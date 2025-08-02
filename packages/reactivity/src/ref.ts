// ref shallowRef
// reactive shallowReactive

import { trackEffect, triggerEffects } from './effect'
import { toReactive } from './reactive'
import { activeEffect, createDep, type DepMap } from './reactiveEffect'

export function ref (value: any) {
  return createRef(value)
}

function createRef (value: any) {
  return new RefImpl(value)
}

class RefImpl {
  public __v_isRef = true
  public _value: any

  public dep: DepMap // 用于收集对应的 effect

  constructor (public _rawValue: any) {
    // 传进来的值可能是个对象
    this._value = toReactive(_rawValue)
  }

  get value () {
    trackRef(this)
    return this._value
  }

  set value (newValue) {
    if (newValue !== this._rawValue) {
      this._rawValue = newValue
      this._value = newValue
      triggerRef(this)
    }
  }
}

export function trackRef (ref) {
  if (activeEffect) {
    /* 
        ! (一次性的响应式) 若当前的 ref 的 dep 有值，则不需要创建，否则就会丢失掉原来绑定的副作用。
             这样会导致 trackEffect 里面无法获取原来绑定的 effect 导致以为收集过了，以至于依赖丢失，表现为数据响应式丢失

        错误点在 使用 computed 时，如果修改了 getter 里面响应式数据，就会重新触发依赖收集，trackRef 中每次 dep 都会重新创建
    */
    trackEffect(
      activeEffect,
      (ref.dep ||= createDep(() => {
        ref.dep = null
      }, 'ref'))
    )
  }
}

export function triggerRef (ref) {
  const dep = ref.dep
  if (dep) {
    triggerEffects(dep)
  }
}

class ObjectRefImpl {
  public __v_isRef = true
  constructor (public _object, public _key) {}

  get value () {
    return this._object[this._key]
  }

  set value (newValue) {
    this._object[this._key] = newValue
  }
}

export function toRef (targetProxy, key) {
  return new ObjectRefImpl(targetProxy, key)
}

export function toRefs (targetProxy) {
  const result = {}
  for (const key in targetProxy) {
    result[key] = toRef(targetProxy, key)
  }
  return result
}

// TODO ! 没太理解这个 API 的作用
/**
 * 访问这个 object 内的属性时，不需要 .value 的形式访问
 * @param targetWithRef 一个 ref 属性构建的 object  例如：{ObjectRefImpl, RefImpl, ...}
 * @example
 * const obj = { name: ref('xiaoxiaolin'), age: 25, showName: true }
 * const stateProxy = proxyRefs({ ...obj, a: 100 })
 *
 * console.log(stateProxy.name, 'stateProxy') // xiaoxiaolin stateProxy
 */
export function proxyRefs (targetWithRef) {
  return new Proxy(targetWithRef, {
    get (target, key, receiver) {
      const value = Reflect.get(target, key, receiver)
      return value.__v_isRef ? value.value : value
    },
    set (target, key, value, receiver) {
      const oldValue = target[key]

      if (oldValue.__v_isRef) {
        oldValue.value = value
        return true
      } else {
        return Reflect.set(target, key, value, receiver)
      }
    }
  })
}

export function isRef (value) {
  return !!(value && value.__v_isRef)
}
