import { ShapeFlags } from '@my_vue/shared'
import { VNode } from '..'

type TeleportInternals = {
  mountChildren: (
    children: VNode[],
    container: HTMLElement,
    anchor: Node,
    parentComponent: any
  ) => void
  patchChildren: (
    n1: VNode,
    n2: VNode,
    el: HTMLElement,
    anchor: any,
    parentComponent: any
  ) => void
  move: (vnode: VNode, container: HTMLElement, anchor: Node | null) => void
  hostQuerySelector: (selector: string) => HTMLElement
}

export interface TeleportProps {
  to: string
  disabled?: boolean
  defer?: boolean
}

export const Teleport = {
  name: 'Teleport',
  __isTeleport: true,
  remove (
    vNode: VNode,
    parentComponent,
    unmountChildren: (children: VNode[], parentComponent) => void
  ) {
    const { shapeFlag, children } = vNode

    if (shapeFlag & ShapeFlags.ARRAY_CHILDREN) {
      // TODO parentComponent 暂时用null代替
      unmountChildren(children as VNode[], parentComponent)
    }
  },
  process (
    n1: VNode | null,
    n2: VNode,
    container: HTMLElement,
    anchor: Node | null,
    parentComponent: HTMLElement,
    internals: TeleportInternals
  ) {
    const { mountChildren, patchChildren, move, hostQuerySelector } = internals

    // TODO ! 这里只考虑了 Teleport 的 children 是一个数组
    if (n1 === null) {
      // 初始化
      const target = (n2.target = hostQuerySelector(
        (n2.props as TeleportProps).to
      ))

      if (target) {
        mountChildren(n2.children as VNode[], target, anchor, parentComponent)
      }
    } else {
      patchChildren(n1, n2, n2.target, anchor, parentComponent)

      // to 选项有变化
      if ((n1.props as TeleportProps).to !== (n2.props as TeleportProps).to) {
        n2.target = hostQuerySelector((n2.props as TeleportProps).to)

        // 移动到其他位置
        const childrenVNode = n2.children as VNode[]
        childrenVNode.forEach(childVNode => move(childVNode, n2.target, anchor))
      }
    }
  }
}

export const isTeleport = (value: any) => value.__isTeleport
