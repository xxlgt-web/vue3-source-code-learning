/**
 * 主要对节点元素的属性操作 class style event ...
 */

import patchClass from './modules/class'
import patchEvent from './modules/event'
import patchStyle from './modules/style'
import patchAttr from './modules/attr'

// type PropKey = 'class' | 'style' | `on${string}`

const eventRegex = /^on[^a-z]/

export function patchProp (el: HTMLElement, key: string, prevValue, nextValue) {
  if (key === 'class') {
    return patchClass(el, nextValue)
  } else if (key === 'style') {
    return patchStyle(el, prevValue, nextValue)
  } else if (eventRegex.test(key)) {
    return patchEvent(el, key, nextValue)
  } else {
    // 普通属性 Attr
    return patchAttr(el, key, nextValue)
  }
}
