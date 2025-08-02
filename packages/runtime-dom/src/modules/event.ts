/*
    div onClick=fn1   onClick=fn2   这样需要涉及事件的解绑和重新绑定

    let fn = fn1
    div onClick = () => fn
    fn = fn2
    后续只要修改fn，就可以进行事件的换绑 性能更好
*/

// interface Invoker extends Function {
//     value: Function
// }

interface HTMLElementWithVel extends HTMLElement {
  _vel?: Record<string, any>
}

/**
 * 创建调用器
 * @param value 调用函数
 */
function createInvoker (value: Function) {
  const invoker = (e: MouseEvent) => invoker.value(e)
  invoker.value = value // 后续只要修改 invoker.value 就可以实现事件的换绑
  return invoker
}

export default function patchEvent (
  el: HTMLElementWithVel,
  rawName: string,
  newHandler: Function
) {
  const eventName = rawName.slice(2).toLowerCase() // onClick -> click

  // 初始化为这个元素创建调用程序集合 {onClick, onMousemove, ...}
  const invokers = el._vel || (el._vel = {})

  // ! addEventListener 可以注册多个同类型的事件回调函数
  // const existInvoker = invokers[eventName] // 粗心大意
  const existInvoker = invokers[rawName]

  // 1.绑定过事件，就只进行换绑
  if (newHandler && existInvoker) {
    return (existInvoker.value = newHandler)
  }

  // 2.第一次绑定
  if (newHandler) {
    const invoker = (invokers[rawName] = createInvoker(newHandler))
    return el.addEventListener(eventName, invoker)
  }

  // 3.现在没有绑定，以前有绑定
  if (existInvoker) {
    el.removeEventListener(eventName, existInvoker)
    invokers[rawName] = null // 清空缓存
  }
}
