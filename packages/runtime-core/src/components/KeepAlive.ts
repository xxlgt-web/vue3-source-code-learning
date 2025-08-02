/*  
    setup (props, { slots }) {
        const vnode = slots.default()

        !!! 这种方式来使用插槽，后续插槽更新也无法进行视图更新
        因为 vnode 通过闭包的形式一直使用的是之前的
        return () => {
            return vnode
        }
    } 
*/

import { getCurrentInstance } from '../component'
import { onMounted, onUpdated } from '../apiLifeCycle'
import { ShapeFlags } from '@my_vue/shared'
import type { VNode } from '../vnode'

type MatchPattern = string | RegExp | (string | RegExp)[]

export interface KeepAliveProps {
  include?: MatchPattern
  exclude?: MatchPattern
  max?: number | string
}

// <KeepAlive key="xxx"></KeepAlive>

export const KeepAlive = {
  name: `KeepAlive`,
  __isKeepAlive: true,
  setup (props: KeepAliveProps, { slots }) {
    const keys = new Set() // 记录哪些组件缓存过
    const cache = new Map() // instance.key | instance.component -> instance.subTree

    let pendingCacheKey = null
    const instance = getCurrentInstance()

    const { move, createElement, unmount: _unmount } = instance.ctx.renderer
    const storageContainer = createElement('div')

    // 缓存组件的虚拟节点，里面有组件的DOM元素
    const cacheSubTree = () => {
      if (pendingCacheKey != null) {
        // 等待组件完成后再缓存
        cache.set(pendingCacheKey, instance.subTree) // 组件挂载之后 组件实例的 subTree 属性才有值
      }
    }
    /* 
      KeepAlive 特有的初始化方法 —— 钩子
      缓存的是组件  => 组件里有 subTree =>  subTree里有el =>  移动到页面中
    */
    // 激活
    instance.ctx.activate = function (vnode, container, anchor) {
      move(vnode, container, anchor) // 将元素直接移入到容器内
    }
    // 卸载
    instance.ctx.deactivate = function (vnode) {
      move(vnode, storageContainer, null)
    }

    onMounted(cacheSubTree)
    onUpdated(cacheSubTree)

    /**
     * 还原 ShapeFlag
     * @example
     * 5 & ~1 = 4
     * 4 & ~1 = 4
     */
    const resetShapeFlag = (vnode: VNode) => {
      vnode.shapeFlag &= ~ShapeFlags.COMPONENT_SHOULD_KEEP_ALIVE
      vnode.shapeFlag &= ~ShapeFlags.COMPONENT_KEPT_ALIVE
    }
    const unmount = (vnode: VNode) => {
      resetShapeFlag(vnode) // 还原 vnode 上的标识，否则无法走移除逻辑
      _unmount(vnode)
    }
    const pruneCacheEntry = key => {
      const cached = cache.get(key) // 获取 key 值缓存的组件
      unmount(cached)

      // 清除 KeepAlive 中的缓存
      cache.delete(key)
      keys.delete(key)
    }

    return () => {
      // slots.default() 放在render函数内部，是为了保证每次时使用的都是最新的插槽
      const vnode: VNode = slots.default()
      const { max } = props

      const comp = vnode.type
      const key = vnode.key == null ? comp : vnode.key

      // 看 KeepAlive 中是否缓存过该插槽内容
      const cacheVNode = cache.get(key)

      pendingCacheKey = key // 记录当前 KeepAlive 缓存的元素

      if (cacheVNode) {
        // 不要再重新创建组件的实例了，直接复用即可
        vnode.component = cacheVNode.component

        // 标记这个组件是缓存过的组件，后续不需要初始化，后续挂载采用其 KeepAlive 组件的 activate 方法
        vnode.shapeFlag |= ShapeFlags.COMPONENT_KEPT_ALIVE

        // 更新 key 的最新位置
        keys.delete(key)
        keys.add(key)
      } else {
        // 没有缓存过就进行记录
        keys.add(key)

        // 添加新的缓存元素时，判断缓存限制是否超出
        if (max && keys.size > parseInt(max as string, 10)) {
          // 达到了最大的缓存个数
          // 获取 Set 中的第一个元素 keys.values().next().value
          pruneCacheEntry(keys.values().next().value)
        }
      }

      // KeepAlive 包裹着的这个组件不需要卸载，卸载 DOM 使用 deactivate 临时放到storageContent中存储
      vnode.shapeFlag |= ShapeFlags.COMPONENT_SHOULD_KEEP_ALIVE
      return vnode
    }
  }
}

export const isKeepAlive = (value: any) => value.__isKeepAlive
