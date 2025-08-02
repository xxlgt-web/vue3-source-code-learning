import { hasOwn } from '@my_vue/shared'

// 组件上的实例属性
const publicProperty = {
  $attrs: instance => instance.attrs,
  $slots: instance => instance.slots,
  $emit: instance => instance.emit
  // ...
}

export const PublicInstanceProxyHandlers: ProxyHandler<any> = {
  get (target, key) {
    // ! data props 中的属性最好不要重名，防止冲突
    const { data, props, setupState } = target

    // 对于一些无法修改的属性 $slots, $attrs ...

    if (data && hasOwn(data, key)) {
      return data[key]
    } else if (props && hasOwn(props, key)) {
      return props[key]
    } else if (setupState && hasOwn(setupState, key)) {
      return setupState[key]
    }

    // 通过不同的策略访问对应的方法
    const getter = publicProperty[key]
    if (getter) return getter(target)
  },
  set (target, key, value) {
    const { data, props, setupState } = target
    if (data && hasOwn(data, key)) {
      data[key] = value
    } else if (props && hasOwn(props, key)) {
      // TODO bug: 用户实际可以修改属性内的嵌套属性（内部不会报错），但是不合法
      // props[key] = value
      console.warn(`${String(key)} is props, but props are readonly`)
      return false
    } else if (setupState && hasOwn(setupState, key)) {
      setupState[key] = value
    }

    return true
  }
}
