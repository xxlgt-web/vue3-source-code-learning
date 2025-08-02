import {
  isFunction,
  isObject,
  isString,
  PatchFlags,
  ShapeFlags
} from '@my_vue/shared'
import {
  type Teleport,
  type TeleportProps,
  isTeleport
} from './components/Teleport'
import type { Slots } from './componentSlots'

export const Text = Symbol('Vue_Text') // 文本节点
export const Fragment = Symbol('Vue_Fragment') // 片段 —— 主要是 Vue组件 的模板中可以不止一个根元素

export function isVNode (value: any) {
  return !!value?.__v_VNode
}

export type FunctionalComponentOptions = {
  props: object | Array<string>
  data: Function
  setup: Function
  render: Function
}

export type VNodeChildrenBasicType = Text | string | number

export type VNode = {
  __v_VNode: boolean
  type: string | symbol | Partial<FunctionalComponentOptions> | typeof Teleport
  props: object | TeleportProps
  children:
    | Array<VNode | VNodeChildrenBasicType>
    | VNodeChildrenBasicType
    | Slots
  shapeFlag: ShapeFlags
  key: string | symbol
  el: HTMLElement | Text | null
  component?: any
  target?: HTMLElement
  ref: any
  patchFlag: PatchFlags
  dynamicChildren?: VNode[] | null
}

export function isSameVNodeType (n1: VNode, n2: VNode) {
  return n1.type === n2.type && n1.key === n2.key
}

export function createVNode (
  type: string,
  props,
  children,
  patchFlag?: PatchFlags
): VNode {
  const shapeFlag = isString(type)
    ? ShapeFlags.ELEMENT // 元素
    : isTeleport(type)
    ? ShapeFlags.TELEPORT // teleport 标识
    : isObject(type)
    ? ShapeFlags.STATEFUL_COMPONENT // 带有状态的组件
    : isFunction(type)
    ? ShapeFlags.FUNCTIONAL_COMPONENT
    : 0

  const vNode = {
    __v_VNode: true,
    type,
    props,
    children,
    shapeFlag,
    key: props?.key, // diff 算法需要的 key
    el: null, // 虚拟节点需要对应的真实节点是谁
    ref: props?.ref || null,
    patchFlag
  }

  if (currentBlock && patchFlag) {
    currentBlock.push(vNode)
  }

  if (children) {
    if (Array.isArray(children)) {
      vNode.shapeFlag |= ShapeFlags.ARRAY_CHILDREN
    } else if (isObject(children)) {
      // 孩子是一个对象，表示这是 插槽
      vNode.shapeFlag |= ShapeFlags.SLOTS_CHILDREN
    } else {
      children = String(children)
      vNode.shapeFlag |= ShapeFlags.TEXT_CHILDREN
    }
  }

  return vNode
}

let currentBlock = null
export function openBlock () {
  currentBlock = []
}

export function closeBlock () {
  currentBlock = null
}

export function setupBlock (vnode) {
  // 当前的 ELementBlock 会收集带有 patchFlag 标识的子节点，用当前的block来收集
  vnode.dynamicChildren = currentBlock
  // 收集完之后关闭
  closeBlock()

  return vnode
}

// block 有收集虚拟节点的能力
export function createElementBlock (
  type: string,
  props,
  children,
  patchFlag: PatchFlags
) {
  const vnode = createVNode(type, props, children, patchFlag)

  return setupBlock(vnode)
}

export const toDisplayString = value => {
  return isString(value)
    ? value
    : value === null
    ? ''
    : isObject(value)
    ? JSON.stringify(value)
    : String(value)
}

export { createVNode as createElementVNode }
