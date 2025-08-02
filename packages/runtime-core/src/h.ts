/* 
    h 方法

    参数类型：
        h(类型)
        h(类型, 属性/子元素)
        h(类型, 属性, 子元素) 标准的

    两个参数：
        1.第二个元素可能是属性，也可能是虚拟节点（__v_isVNode = true）
        2.第二个参数就是一个数组
        3.其他情况就是属性
        4.直接传递非对象的就是文本
        5.

    参数类型超过 三个（第二个参数只能是属性）
    h(类型, 属性, 子元素, 子元素, ...)
        h("div", {}, "初始化", "初始化")
*/

import { isObject } from '@my_vue/shared'
import { createVNode, isVNode } from './vnode'

export function h (type, propsOrChildren?, children?) {
  let argsLength = arguments.length

  if (argsLength === 2) {
    // 虚拟节点 h("div", h("span"))
    if (isVNode(propsOrChildren)) {
      return createVNode(type, null, [propsOrChildren])
    }

    // 属性
    if (isObject(propsOrChildren) && !Array.isArray(propsOrChildren)) {
      return createVNode(type, propsOrChildren, null)
    }

    // propsOrChildren 是 数组或者文本
    return createVNode(type, null, propsOrChildren)
  } else {
    if (argsLength > 3) {
      children = Array.from(arguments).slice(2)
    }

    if (argsLength === 3 && isVNode(children)) {
      children = [children]
    }

    //  === 3 || === 1
    return createVNode(type, propsOrChildren, children) // h("div", {class: "app"}, "初始化")
  }
}
