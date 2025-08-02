import { isNumber, isString, PatchFlags, ShapeFlags } from '@my_vue/shared'
import { isRef, ReactiveEffect } from '@my_vue/reactivity'
import { rendererOptions } from '@my_vue/runtime-dom'
import {
  Fragment,
  isSameVNodeType,
  Text,
  type VNodeChildrenBasicType,
  type VNode
} from './vnode'
import { h } from './h'
import { getSequence } from './getSequence'
import { queueJob } from './scheduler'
import { createComponentInstance, setupComponent } from './component'
import type { Teleport } from './components/Teleport'
import { invokeArrayFns } from './apiLifeCycle'
import { hasChangeProps, updateProps } from './componentProps'
import { type Slots, updateSlots } from './componentSlots'
import { isKeepAlive } from './components/KeepAlive'

/**
 * 创建一个渲染器
 * @param options 渲染相关方法
 */
export function createRenderer (renderOptions: typeof rendererOptions) {
  const {
    insert: hostInsert,
    remove: hostRemove,
    createElement: hostCreateElement,
    createText: hostCreateText,
    setText: hostSetText,
    setElementText: hostSetElementText,
    parentNode: hostParentNode,
    nextSibling: hostNextSibling,
    setScopeId: hostSetScopeId,
    querySelector: hostQuerySelector,
    patchProp: hostPatchProp
  } = renderOptions

  const normalize = (
    children:
      | Array<VNode | VNodeChildrenBasicType>
      | VNodeChildrenBasicType
      | Slots
  ) => {
    if (Array.isArray(children)) {
      for (let i = 0; i < children.length; i++) {
        if (isString(children[i]) || isNumber(children[i])) {
          children[i] = children[i] = h(Text, null, String(children[i]))
        }
      }
    }

    return children
  }

  const mountChildren = (
    children: VNode[],
    container: HTMLElement,
    anchor: Node | null,
    parentComponent
  ) => {
    // 孩子可能是单纯的文本
    normalize(children)
    for (let i = 0; i < children.length; i++) {
      patch(null, children[i], container, anchor, parentComponent)
    }
  }

  const unmountChildren = (children: VNode[], parentComponent) => {
    for (let i = 0; i < children.length; i++) {
      unmount(children[i], parentComponent)
    }
  }

  /**
   * 挂载元素
   * @param vNode 待挂载的 vNode
   * @param container 挂载 vNode DOM元素
   */
  const mountElement = (
    vNode: VNode,
    container: HTMLElement,
    anchor: Node | null = null,
    parentComponent
  ) => {
    const { type, children, props, shapeFlag } = vNode

    const el = hostCreateElement(type as string)

    /* 
        虚拟节点与真实DOM元素创建关联
        可以方便下次 diff 算法进行更新对应的 DOM元素（el）
    */
    vNode.el = el

    if (props) {
      for (const key in props) {
        hostPatchProp(el, key, null, props[key])
      }
    }

    // 9 & 8 = 8 > 0 说明儿子是文本元素
    if (shapeFlag & ShapeFlags.TEXT_CHILDREN)
      hostSetElementText(el, children as string)

    // 17 & 16 = 16 > 0 说明儿子是数组元素
    if (shapeFlag & ShapeFlags.ARRAY_CHILDREN) {
      mountChildren(children as [], el, anchor, parentComponent)
    }

    hostInsert(el, container, anchor)
  }

  /**
   * 比较DOM元素更新前后的 props
   * @param oldProps 旧 props
   * @param newProps 新 props
   * @param el 虚拟DOM对应的真实DOM
   */
  const patchProps = (oldProps: object, newProps: object, el: HTMLElement) => {
    // 新的全部要生效
    for (const key in newProps) {
      hostPatchProp(el, key, oldProps[key], newProps[key])
    }

    for (const key in oldProps) {
      if (!(key in newProps)) {
        hostPatchProp(el, key, oldProps[key], null)
      }
    }
  }

  /**
   * 全量diff/递归diff（比较消耗性能） —— 比较所有孩子
   * @param oldChildren 旧孩子子节点
   * @param newChildren 新孩子子节点
   * @param container 对应的真实 父节点
   * @description
   * 还有一个快速 diff（基于模板编译的）
   */
  const patchKeyedChildren = (
    oldChildren: VNode[],
    newChildren: VNode[],
    container: HTMLElement,
    parentComponent
  ) => {
    let start = 0
    let oldEnd = oldChildren.length - 1
    let newEnd = newChildren.length - 1

    /* 
        全量 diff：采用双端指针法

        1.头部相同 尾部元素需要删除 在尾部插入元素 （删除、插入顺序不强制）
        2.尾部相同 头部元素需要删除 在头部插入元素 （如果先删除，后插入，anchor = s2[0].el）
        3.只删除元素
        4.只增加元素 （s2 为 []时，表示在尾部插入，否则在头部插入）
        5.头部相同 尾部相同 中间需要删除元素 中间需要插入元素 （如果先删除，后插入，anchor = s2[0].el）

        复用 [0, start) (oldEnd, oldChildren.length)
        移除 [start, oldEnd]
        插入 [start, newEnd]
    */

    // 左指针
    while (start <= oldEnd && start <= newEnd) {
      if (isSameVNodeType(oldChildren[start], newChildren[start])) {
        // 递归比较
        patch(oldChildren[start], newChildren[start], container)
      } else {
        break
      }
      start++
    }

    // 右指针
    while (start <= oldEnd && start <= newEnd) {
      if (isSameVNodeType(oldChildren[oldEnd], newChildren[newEnd])) {
        // 递归比较
        patch(oldChildren[oldEnd], newChildren[newEnd], container)
      } else {
        break
      }
      oldEnd--
      newEnd--
    }

    // const s1 = oldChildren.slice(0, start) // 复用元素 左
    // const s2 = oldChildren.slice(oldEnd + 1, oldChildren.length) // 复用元素 右
    // const removeElements = oldChildren.slice(start, oldEnd + 1) // 删除元素
    // const insertElements = newChildren.slice(start, newEnd + 1) // 新增元素

    // 有删除元素 removeElements.length === start <= oldEnd
    if (start <= oldEnd) {
      //  既有删除元素，也有插入元素时

      // 方式一：先插入，后删除

      // 做一个映射表用于快速查找 可复用的 元素，看老的是否在在新的里面还有没有，没有就删除，有就更新复用
      const keyToNewIndexMap: Map<PropertyKey, number> = new Map()

      if (start <= newEnd) {
        const toBePatched = newEnd - start + 1 // 需要 patch 的元素数量

        // 待插入元素在 newChildren 映射其老数组中的位置
        const newIndexToOldIndexMap = new Array(toBePatched).fill(0) // 0表示该元素在 newChildren 中不存在 属于新增元素

        for (let index = start; index <= newEnd; index++) {
          const vNode = newChildren[index]
          keyToNewIndexMap.set(vNode.key, index)
        }

        // 先检查元素的复用
        for (let index = start; index <= oldEnd; index++) {
          const vNode = oldChildren[index]
          if (keyToNewIndexMap.has(vNode.key)) {
            const newIndex = keyToNewIndexMap.get(vNode.key)
            patch(vNode, newChildren[newIndex], container)

            // newIndex是在新数组中的位置 index 是老数组中的位置
            newIndexToOldIndexMap[newIndex - start] = index
          }
        }

        // 再插入元素 —— 从前往后插入 ——— 因为 insertBefore 无法复用元素
        // const anchor = oldChildren[oldEnd + 1]?.el || null // 尾部删除，尾部插入 锚点就为 null
        // for (let index = start; index <= newEnd; index++) {
        //   const vNode = newChildren[index]
        //   if (vNode.el) {
        //     hostInsert(vNode.el, container, anchor) // 复用元素直接插入
        //   } else {
        //     patch(null, vNode, container, anchor) // 新增
        //   }
        // }
        const longestIncreasingSubsequence = getSequence(newIndexToOldIndexMap)

        let j = longestIncreasingSubsequence.length - 1
        // 再插入元素 —— 从后往前插入
        for (let index = toBePatched - 1; index >= 0; index--) {
          // index 3 2 1 0
          const newIndex = start + index
          const vNode = newChildren[newIndex]
          const anchor = newChildren[newIndex + 1]?.el || null
          if (!vNode.el) {
            patch(null, vNode, container, anchor, parentComponent) // 新增
          } else {
            if (j >= 0 && longestIncreasingSubsequence[j] === index) {
              // TODO 做了 diff 算法的优化 —— 复用重复元素
              j--
            } else {
              hostInsert(vNode.el, container, anchor) // 复用元素直接插入
            }
          }
        }
      }

      // 插入后 删除元素
      for (let index = start; index <= oldEnd; index++) {
        const vNode = oldChildren[index]
        // 移除元素在 keyToNewIndexMap 中存在，表示该元素是可以复用的，不用删除
        if (keyToNewIndexMap.has(vNode.key)) continue
        unmount(vNode, parentComponent)
      }

      !keyToNewIndexMap.size && keyToNewIndexMap.clear()

      /*
        方式二：先删除，后插入 —— // ! 不方便复用元素
        复用 s1 = [0, start) s2 = (oldEnd, oldChildren.length) 有两段
        移除 [start, oldEnd]
        插入 [start, newEnd]

        1.头部相同 尾部元素需要删除 在尾部插入元素 （删除、插入顺序不强制）
        2.尾部相同 头部元素需要删除 在头部插入元素 （如果先删除，后插入，anchor = s2[0].el）
        3.只删除元素
        4.只增加元素 （s2 为 []时，表示在尾部插入，否则在头部插入）
        5.头部相同 尾部相同 中间需要删除元素 中间需要插入元素 （如果先删除，后插入，anchor = s2[0].el）

        如果先删除元素，这时候就需要判断 s2 列表是否为空，来判断 anchor 是否为空
        
        先删除元素的伪代码 —— 不方便复用元素
        s1,s2 已知是复用元素的两段
        if (insertElements.length) {
          let anchor = null
          if (s2.length) {
            anchor = s2[0].el
          } 
          先删除元素 循环 unmount
          再增加元素 循环 patch(null, vNode, container, anchor)
        } else {
          只删除元素 循环 unmount
        }
        

        if (insertElements.length) {
        // 既有删除元素，又有插入元素，说明 s1 s2 均不为空，检查删除元素列表中还有没有可以复用的
        let index = start
        for (const vNode of insertElements) {
          keyToNewIndexMap.set(vNode.key, index++)
        }
        let anchor = null
        if (s2.length) anchor = s2[0].el // 确定插入到头部/中间，还是直接插入到尾部
          for (const vNode of removeElements) {
            unmount(vNode)
          }
          for (const vNode of insertElements) {
            patch(null, vNode, container, anchor)
          }
        } else {
          for (const vNode of removeElements) {
            unmount(vNode)
          }
        }
      */
    }

    // 只涉及插入元素
    else {
      // start 为 0 时，都是从头部插入，否则是从末尾插入
      const anchor = start === 0 ? (oldChildren[0] as VNode).el : null
      for (let index = start; index <= newEnd; index++) {
        const vNode = newChildren[index]
        patch(null, vNode, container, anchor, parentComponent)
      }
    }
  }

  /**
   * 比较相同 type 的节点
   * @param n1 旧 vNode
   * @param n2 新 vNode
   * @param el 虚拟DOM对应的真实DOM
   */
  const patchChildren = (
    n1: VNode,
    n2: VNode,
    el: HTMLElement,
    anchor,
    parentComponent
  ) => {
    // 子节点的可能性：text array null
    const oldChildren = n1.children
    const newChildren = normalize(n2.children)

    const prevShapeFlag = n1.shapeFlag
    const shapeFlag = n2.shapeFlag

    /* 
        ● 新的是文本，老的是数组，移除老的
        ● 新的是文本，老的也是文本，替换新文本即可

        ● 老的是数组，新的是数组，全量diff算法
        ● 老的是数组，新的不是数组，移除老的子节点

        ● 老的是文本，新的是空，清空文本
        ● 老的是文本，新的是数组，清空文本，挂载新节点
    */
    // console.log(prevShapeFlag, shapeFlag)

    if (shapeFlag & ShapeFlags.TEXT_CHILDREN) {
      // 老的是数组，全部删除掉
      if (prevShapeFlag & ShapeFlags.ARRAY_CHILDREN) {
        unmountChildren(oldChildren as VNode[], parentComponent)
      }

      // 老的是文本或者空，全部以新的文本为主
      if (newChildren !== oldChildren) {
        hostSetElementText(el, newChildren as string)
      }
    } else {
      // 新的是数组或空
      if (prevShapeFlag & ShapeFlags.ARRAY_CHILDREN) {
        if (shapeFlag & ShapeFlags.ARRAY_CHILDREN) {
          patchKeyedChildren(
            oldChildren as VNode[],
            newChildren as VNode[],
            el,
            parentComponent
          ) // 全量 diff算法
        } else {
          unmountChildren(oldChildren as VNode[], parentComponent) // oldChildren 为空
        }
      } else {
        // 老的是文本或者空
        if (prevShapeFlag & ShapeFlags.TEXT_CHILDREN) {
          hostSetElementText(el, '') // <div>123</div> => <div></div>
        }

        if (shapeFlag & ShapeFlags.ARRAY_CHILDREN) {
          mountChildren(newChildren as VNode[], el, anchor, parentComponent)
        }
      }
    }
  }

  const patchBlockChildren = (
    oldChildren: VNode[],
    newChildren: VNode[],
    el: HTMLElement,
    anchor,
    parentComponent
  ) => {
    for (let i = 0, len = newChildren.length; i < len; i++) {
      const oldVNode = oldChildren[i]
      const newVNode = newChildren[i]
      patch(oldVNode, newVNode, el, anchor, parentComponent)
    }
  }

  /**
   * 新旧节点 diff
   * @param n1 旧 vNode
   * @param n2 新 vNode
   * @param container 虚拟DOM待挂载容器
   * @description
   * 1. 比较元素差异，肯定要复用元素
   * 2. 比较属性和元素的子节点
   */
  const patchElement = (n1, n2: VNode, anchor, parentComponent) => {
    let el = (n2.el = n1.el) // 对DOM元素的复用

    const oldProps = n1.props || {}
    const newProps = n2.props || {}

    // TODO 在比较元素的时候 针对某个属性来进行比较
    const { patchFlag, dynamicChildren } = n2

    if (dynamicChildren) {
      // 线性比对
      patchBlockChildren(
        n1.dynamicChildren,
        dynamicChildren,
        el,
        anchor,
        parentComponent
      )
    } else {
      // 没有动态节点，全量diff
      patchChildren(n1, n2, el, anchor, parentComponent)
    }

    if (patchFlag > 0) {
      // 靶向更新
      // TODO style、class ...
      if (patchFlag & PatchFlags.STYLE) {
      }
      if (patchFlag & PatchFlags.CLASS) {
      }
      if (patchFlag & PatchFlags.TEXT) {
        // 只要儿子是动态的，只比较文本
        hostSetElementText(el, n2.children as string)
        return
      }
    } else {
      // 针对普通DOM元素
      patchProps(oldProps, newProps, el)
    }
  }

  /**
   * 处理元素
   * @param n1 旧 vNode
   * @param n2 新 vNode
   * @param container 挂载节点
   */
  const processElement = (
    n1: VNode,
    n2: VNode,
    container: HTMLElement,
    anchor: Node | null,
    parentComponent
  ) => {
    if (n1 === null) {
      // 初始化操作
      mountElement(n2, container, anchor, parentComponent)
    } else {
      patchElement(n1, n2, anchor, parentComponent)
    }
  }

  const processText = (
    n1: VNode,
    n2: VNode,
    container: HTMLElement,
    anchor: Node | null
  ) => {
    if (n1 === null) {
      // 新建文本节点
      hostInsert(
        (n2.el = hostCreateText(n2.children as string)),
        container,
        anchor
      )
    } else {
      // 更新文本
      const el = (n2.el = n1.el!)
      if (n2.children !== n1.children) {
        hostSetText(el as HTMLElement, n2.children as string)
      }
    }
  }

  const processFragment = (
    n1: VNode,
    n2: VNode,
    container: HTMLElement,
    anchor: Node | null,
    parentComponent
  ) => {
    if (n1 === null) {
      // 初始化操作
      mountChildren(n2.children as VNode[], container, anchor, parentComponent)
    } else {
      // 更新操作
      patchChildren(n1, n2, container, anchor, parentComponent)
    }
  }

  const processTeleport = (
    n1: VNode,
    n2: VNode,
    container: HTMLElement,
    anchor: Node | null,
    parentComponent
  ) => {
    const { process } = n2.type as typeof Teleport
    process(n1, n2, container, anchor, parentComponent, {
      mountChildren,
      patchChildren,
      hostQuerySelector,
      move (vnode: VNode, container: HTMLElement, anchor: Node | null) {
        hostInsert(
          vnode.component ? vnode.component.subTree.el : vnode.el,
          container,
          anchor
        )
      }
    })
  }

  const updateComponentPreRender = (instance, nextVNode: VNode) => {
    instance.next = null // 重置
    instance.vnode = nextVNode

    const prevProps = instance.props
    const nextProps = nextVNode.props

    // 外部传递 props 更新
    updateProps(instance, nextProps, prevProps)
    // 组件更新需要更新插槽
    updateSlots(instance, nextVNode.children as Slots)
  }

  const renderComponent = instance => {
    const {
      render,
      vnode: { shapeFlag, type },
      proxy,
      attrs,
      slots
    } = instance

    if (shapeFlag & ShapeFlags.STATEFUL_COMPONENT) {
      return render.call(proxy, proxy)
    } else {
      // 函数式组件 Vue3已经废弃
      return type(attrs, { slots })
    }
  }

  const setupRenderEffect = (
    instance,
    container: HTMLElement,
    anchor: Node | null
  ) => {
    const componentUpdateFn = () => {
      // 需要区分初始化，还是更新操作
      if (!instance.isMounted) {
        const { bm, m } = instance // 在函数内部拿取最新的生命周期函数
        // console.log('component mount')
        if (bm) invokeArrayFns(bm)

        const subTree = renderComponent(instance) // 组件真正页面的虚拟节点
        patch(null, subTree, container, anchor, instance)
        instance.isMounted = true
        instance.subTree = subTree
        instance.vnode.el = subTree.el

        if (m) {
          // TODO 这里使用 异步 的原因是为了保证 onMounted 里面修改响应式数据的时候，需要触发更新。也为了能够获取 真实DOM
          Promise.resolve().then(() => invokeArrayFns(m))
          // invokeArrayFns(m)
        }
      } else {
        // 基于组件的状态进行更新
        // console.log('component update')
        const { next, vnode, bu, u } = instance

        if (next) {
          // next有值，表示组件有 props slots 需要更新
          next.el = vnode.el
          updateComponentPreRender(instance, next)
        }

        if (bu) invokeArrayFns(bu)

        const prevSubTree = instance.subTree
        const nextSubTree = renderComponent(instance)
        instance.subTree = nextSubTree
        instance.vnode.el = nextSubTree.el
        patch(prevSubTree, nextSubTree, container, anchor, instance)

        if (u) invokeArrayFns(u)
      }
    }

    const effect = new ReactiveEffect(componentUpdateFn, () => queueJob(update))

    instance.effect = effect

    const update = (instance.update = effect.run.bind(effect))
    update()
  }

  /** 判断组件的 props slots 是否发生变化，是否需要更新组件 */
  const shouldUpdateComponent = (n1: VNode, n2: VNode) => {
    const { props: prevProps, children: prevChildren } = n1
    const { props: nextProps, children: nextChildren } = n2

    if (prevChildren || nextChildren) return true // 有插槽直接走重新渲染

    if (prevProps === nextProps) return false

    // props 不一致，更新
    return hasChangeProps(prevProps, nextProps)
  }

  /**
   * 组件更新
   * @param n1 老组件的虚拟DOM
   * @param n2 新组件的虚拟DOM
   * @description
   * 组件的更新有三种情况：1.状态（响应式数据data）;2.属性（props）;3.插槽（slot 也是属性 children）
   */
  const updateComponent = (n1: VNode, n2: VNode) => {
    const instance = (n2.component = n1.component) // 复用组件的实例

    // props、slot变化
    if (shouldUpdateComponent(n1, n2)) {
      // 如果调用 update，next有值，则表示 props（属性）、slot（插槽） 更新
      instance.next = n2

      // 更新逻辑统一到 componentUpdateFn 中
      instance.update()
    } else {
      // props slots 没有变化，无需更新，复用即可
      n2.el = n1.el
      instance.vnode = n2
    }
  }

  const mountComponent = (
    initialVNode: VNode,
    container: HTMLElement,
    anchor: Node | null,
    parentComponent
  ) => {
    // 组件可以基于自己的状态重新渲染 -> effect

    // 1.创建组件实例
    const instance = (initialVNode.component = createComponentInstance(
      initialVNode,
      parentComponent
    ))

    if (isKeepAlive(initialVNode.type)) {
      // 给 KeepAlive 包括的组件（DOM元素）的父元素赋予 renderer 属性，可操作其组件的移动（缓存）、卸载
      const internals = {
        createElement: hostCreateElement, // 内部需要创建一个 div 来缓存 DOM
        move (vnode, container, anchor) {
          // 需要把之前渲染的 DOM 放入到容器中
          hostInsert(vnode.component.subTree.el, container, anchor)
        },
        unmount // 组件切换需要将现在容器中的元素移除
      }
      instance.ctx.renderer = internals
    }
    // console.log('initialVNode:', initialVNode)
    // console.log('instance:', instance)

    // 2.给实例属性赋值
    setupComponent(instance)
    // 3. 创建 effect
    setupRenderEffect(instance, container, anchor)
  }

  /** 处理组件 */
  const processComponent = (
    n1: VNode,
    n2: VNode,
    container: HTMLElement,
    anchor: Node | null,
    parentComponent
  ) => {
    if (n1 === null) {
      if (n2.shapeFlag & ShapeFlags.COMPONENT_KEPT_ALIVE) {
        // 需要走 KeepAlive 中的  activate 事件
        parentComponent.ctx.activate(n2, container, anchor)
      } else {
        // 初始化操作
        mountComponent(n2, container, anchor, parentComponent)
      }
    } else {
      // 组件更新操作
      updateComponent(n1, n2)
    }
  }

  /**
   * 更新节点
   * @param n1 旧 vNode
   * @param n2 新 vNode
   * @param container 挂载节点
   * @description
   * 初始化渲染走这里，更新也走这里
   * n1 为 null 说明是初始化，反之不是初始化
   */
  const patch = (
    n1: VNode,
    n2: VNode,
    container: HTMLElement,
    anchor: Node | null = null,
    parentComponent = null
  ) => {
    // console.log(n1, n2, container)

    // 渲染相同元素
    if (n1 === n2) return

    // TODO 不是相同类型节点 type key
    if (n1 && !isSameVNodeType(n1, n2)) {
      unmount(n1, parentComponent)

      n1 = null // 暴力：直接移除老DOM，初始化新的DOM元素
    }

    const { type, shapeFlag, ref } = n2

    switch (type) {
      case Text:
        processText(n1, n2, container, anchor)
        break
      case Fragment:
        processFragment(n1, n2, container, anchor, parentComponent)
        break
      default:
        /* 
          通过 shapeFlag 判断节点类型
          处理 DOM 元素还是处理 component、suspense、keep-alive ...
        */
        if (shapeFlag & ShapeFlags.ELEMENT) {
          processElement(n1, n2, container, anchor, parentComponent)
        } else if (shapeFlag & ShapeFlags.TELEPORT) {
          processTeleport(n1, n2, container, anchor, parentComponent)
        } else if (shapeFlag & ShapeFlags.COMPONENT) {
          // 对组件的处理 COMPONENT = ShapeFlags.STATEFUL_COMPONENT | ShapeFlags.FUNCTIONAL_COMPONENT
          processComponent(n1, n2, container, anchor, parentComponent) // vue3中已经不建议使用 functional component，没有性能节约
        }
    }

    if (ref != null) {
      setRef(ref, n2)
    }
  }

  const setRef = (rawRef: any, vNode: VNode) => {
    const { shapeFlag, component } = vNode

    let value =
      shapeFlag & ShapeFlags.STATEFUL_COMPONENT
        ? component.exposed || component.proxy
        : vNode.el

    if (isRef(rawRef)) {
      rawRef.value = value
    }
  }

  /**
   * 卸载虚拟节点对应的真实元素
   * @param vNode 虚拟节点
   */
  const unmount = (vNode: VNode, parentComponent) => {
    const { type, shapeFlag } = vNode

    const performance = () => {
      hostRemove(vNode.el as HTMLElement)
      // alert('删除 DOM 元素了')
    }

    if (shapeFlag & ShapeFlags.COMPONENT_SHOULD_KEEP_ALIVE) {
      // KeepAlive 包裹的元素不需要真的卸载
      parentComponent.ctx.deactivate(vNode)
    } else if (type === Fragment) {
      unmountChildren(vNode.children as VNode[], parentComponent)
    } else if (shapeFlag & ShapeFlags.COMPONENT) {
      // 卸载组件：组件的虚拟节点是 subTree
      unmount(vNode.component.subTree, parentComponent)
    } else if (shapeFlag & ShapeFlags.TELEPORT) {
      // 卸载组件：组件的虚拟节点是 subTree
      ;(type as typeof Teleport).remove(vNode, parentComponent, unmountChildren)
    } else {
      performance()
    }
  }

  /**
   * 将虚拟节点 渲染成 真实节点
   * @param vNode 虚拟节点
   * @param mountNode 挂载节点
   */
  const render = (vNode: VNode, mountNode: any | HTMLElement) => {
    if (vNode === null) {
      if (mountNode._vnode) {
        // 移除当前容器中的DOM元素
        unmount(mountNode._vnode, null)
      }
    } else {
      patch(mountNode._vnode || null, vNode, mountNode)
    }

    // 将虚拟节点挂载到 mountNode 上
    mountNode._vnode = vNode
  }

  return {
    render
  }
}
