import { currentInstance } from './component'

export const provide = (key: string | symbol, value: any) => {
  /* 
    子组件用的是父组件提供的数据，子提供了顺序

    父组件： { a: 1 }
    子组件： { a: 1, b: 2 }
    子组件提供的新属性应该和父组件没关系

    provide 可以多次使用，需要注意 provides 中属性的新增
 */

  // 建立在组件基础上的
  if (!currentInstance) return

  const parentProvides = currentInstance.parent?.provides
  let provides = currentInstance.provides

  // 初始化 provides 的时候，直接使用的是 parent.provides
  if (parentProvides === provides) {
    // 如果子组件上新增了 provides 需要拷贝一份全新的
    provides = currentInstance.provides = Object.create(provides)
  }

  provides[key] = value
}

export const inject = (key: string | symbol, defaultValue: any = undefined) => {
  if (!currentInstance) return

  const parentProvides = currentInstance.parent?.provides
  //   console.log(parentProvides, currentInstance.vnode.type.name, 'parentProvides')

  if (parentProvides && key in parentProvides) {
    return parentProvides[key]
  } else {
    return defaultValue
  }
}
