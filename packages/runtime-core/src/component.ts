import { proxyRefs, reactive } from '@my_vue/reactivity'
import { isFunction } from '@my_vue/shared'
import { FunctionalComponentOptions, VNode } from './vnode'
import { PublicInstanceProxyHandlers } from './componentPublicInstance'
import { initSlots } from './componentSlots'
import { initProps } from './componentProps'
import { emit } from './componentEmit'

/**
 * 创建组件实例
 * @param vnode 组件的虚拟节点
 * @param parent 父组件实例
 * @returns 组件实例
 */
export const createComponentInstance = (vnode: VNode, parent) => {
  const instance = {
    vnode, // 函数式组件，配置项在 type 属性上
    subTree: null, // 组件的子节点 render函数的返回值-vNode
    effect: null,
    update: null, // 是否更新完成
    propsOptions: (vnode.type as FunctionalComponentOptions).props,
    proxy: null, // 用来代理 props attrs data 方便用户使用
    render: null, //  render 函数

    // 父组件
    parent,
    provides: parent ? parent.provides : Object.create(null), // 后代所有组件的 provide 都一样
    ctx: {
      renderer: {},
      activate: null,
      deactivate: null
    }, // 如果是 KeepAlive 组件，就将 DOM API 放到这个属性上

    // emit
    emit: null,

    // expose
    exposed: null,

    // state
    data: {},
    props: {},
    attrs: {},
    slots: {},
    setupState: {},

    // 组件的状态
    isMounted: false, // 是否挂载完成
    isUnmounted: false,

    // 生命周期
    bc: null,
    c: null,
    bm: null,
    m: null,
    bu: null,
    u: null,
    bum: null,
    um: null,
    da: null,
    a: null,
    rtg: null,
    rtc: null,
    ec: null,
    sp: null
  }

  instance.emit = emit.bind(null, instance)

  return instance
}

/**
 * 为组件实例赋值
 * @param instance 组件实例
 */
export const setupComponent = instance => {
  const { vnode } = instance

  // 元素更新：n2.el = n1.el
  // 组件更新 n2.component.subTree.el = n1.component.subTree.el
  initProps(instance, vnode.props) // 根据 propsOptions 区分 props,attrs
  initSlots(instance, vnode.children)

  /* render 方法的this，参数proxy 应该可以访问到 data props attrs */
  instance.proxy = new Proxy(instance, PublicInstanceProxyHandlers) // 赋值代理对象

  // 初始化 data
  const { data = () => ({}), render, setup } = vnode.type

  if (setup) {
    const setupContext = {
      // emit, slots, attrs, expose
      slots: instance.slots,
      attrs: instance.attrs,
      emit: instance.emit,
      expose: (value: object) => {
        if (instance.exposed) {
          console.warn(`expose() should be called only once per setup().`)
        } else {
          instance.exposed = value || {}
        }
      }
    }

    setCurrentInstance(instance) // setup 函数执行前 保存当前组件实例
    const setupResult = setup(instance.props, setupContext)
    unsetCurrentInstance() // setup 函数执行完 卸载组件实例

    if (isFunction(setupResult)) {
      // setupResult 是 render 函数
      instance.render = setupResult
    } else {
      // setupResult 是 对象
      instance.setupState = proxyRefs(setupResult) // 将返回的值脱 ref
    }
  }

  // 组件的状态
  if (!isFunction(data)) {
    console.warn('data option must be a function')
  } else {
    instance.data = reactive(data.call(instance.proxy))
  }

  if (!instance.render) instance.render = render
}

// 全局保存当前组件的示例，类似于 effect 中的 activeEffect
export let currentInstance: any = null
export const getCurrentInstance = () => currentInstance
export const setCurrentInstance = instance => {
  currentInstance = instance
}
export const unsetCurrentInstance = () => {
  currentInstance = null
}
