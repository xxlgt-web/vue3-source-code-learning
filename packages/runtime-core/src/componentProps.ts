import { reactive } from '@my_vue/reactivity'

/**
 * 初始化组件上的属性 props attrs
 * @param instance 组件实例
 * @param rawProps 组件上传递的原始 props
 */
export const initProps = (instance, rawProps: object) => {
  const { propsOptions = {} } = instance // 组件上定义的 props 选项
  const props = {}
  const attrs = {}

  if (rawProps) {
    for (const key in rawProps) {
      //  TODO ! value 未做 props 定义时的类型校验
      const value = rawProps[key]
      if (key in propsOptions) {
        // props
        props[key] = value
      } else {
        // attrs
        attrs[key] = value
      }
    }
  }

  instance.props = reactive(props) // props 不需要深度代理，组件不能更改属性 源码使用的是 shallowReactive
  instance.attrs = attrs
}

/** 更新组件的 props */
export const updateProps = (instance, nextProps: object, prevProps: object) => {
  // if (hasChangeProps(prevProps, nextProps)) {
  // 更新 props
  for (const key in nextProps) {
    instance.props[key] = nextProps[key]
  }

  // 删除 无用的props
  for (const key in instance.props) {
    if (!(key in nextProps)) delete instance.props[key]
  }
  // }
}

/** 比较组件内的 props */
export const hasChangeProps = (prevProps: object, nextProps: object) => {
  // 长度不一样
  if (Object.keys(nextProps).length !== Object.keys(prevProps).length)
    return true

  // 遍历新旧属性的值，判断是否发生变化
  for (const key in nextProps) {
    // TODO 只能判断props 值、引用的改变，无法判断 对象、数组的引用内部的变化
    if (nextProps[key] !== prevProps[key]) return true
  }

  return false
}
