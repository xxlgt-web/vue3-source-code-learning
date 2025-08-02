/**
 * 主要是 浏览器环境下对DOM节点元素的 增删改查操作
 */
export const nodeOpt = {
  // 增
  insert: (
    el: HTMLElement | Node,
    parent: HTMLElement,
    anchor?: Node | null
  ) => {
    // parent.insertBefore(el,  null)  === parent.appendChild(el)
    parent.insertBefore(el, anchor || null)
  },

  // 移除节点
  remove: (node: HTMLElement) => {
    const parent = node.parentNode
    if (parent) {
      parent.removeChild(node)
    }
  },

  createElement: (tag: string) => document.createElement(tag),
  createText: (text: string) => document.createTextNode(text),

  // 设置文本
  setText: (node: HTMLElement, text: string) => {
    node.nodeValue = text
  },

  // 设置元素文本
  setElementText: (node: HTMLElement, text: string) => {
    node.textContent = text
  },

  parentNode: (node: HTMLElement) => (node.parentNode as HTMLElement) || null,

  nextSibling: (node: HTMLElement) => node.nextSibling,

  setScopeId (node: HTMLElement, id: string) {
    node.setAttribute(id, '')
  },

  querySelector: (selector: string): HTMLElement =>
    document.querySelector(selector)
}
