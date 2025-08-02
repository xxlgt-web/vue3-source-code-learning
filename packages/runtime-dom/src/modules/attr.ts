export default function patchAttr (
  el: HTMLElement,
  attrKey: string,
  value: string
) {
  value ? el.setAttribute(attrKey, value) : el.removeAttribute(attrKey)
}
