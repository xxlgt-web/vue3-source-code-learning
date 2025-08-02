// 涉及到样式更新的一个 diff

export default function patchStyle (
  el: HTMLElement,
  prevStyleValue: CSSStyleDeclaration,
  nextStyleValue: CSSStyleDeclaration
) {
  if (!nextStyleValue) {
    el.removeAttribute('style')
    return
  }

  let style = el.style

  // 新样式
  for (const nextStyleKey in nextStyleValue) {
    style[nextStyleKey] = nextStyleValue[nextStyleKey] // 新样式全部要生效
  }

  // 处理旧样式
  if (prevStyleValue) {
    for (const prevStyleKey in prevStyleValue) {
      // 看以前的属性，现在有没有，没有就删除掉 undefined == null 为 true
      if (nextStyleValue[prevStyleKey] == null) {
        // if (!(prevStyleKey in nextStyleValue)) {
        style[prevStyleKey] = null
      }
    }
  }
}
