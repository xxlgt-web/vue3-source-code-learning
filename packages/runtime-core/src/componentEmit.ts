export const emit = function (instance, event: string, ...payload: any[]) {
  // 父组件传递给子组件的所有属性都在 子组件 vnode 的 props 上
  let props = instance.vnode.props || {}

  const eventName = `on${event[0].toLocaleUpperCase()}${event.slice(1)}`
  const handler = props[eventName]

  handler && handler(...payload)
}
