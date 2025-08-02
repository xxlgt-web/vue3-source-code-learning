import {
  currentInstance,
  setCurrentInstance,
  unsetCurrentInstance
} from './component'

export enum LifecycleHooks {
  BEFORE_CREATE = 'bc',
  CREATED = 'c',
  BEFORE_MOUNT = 'bm',
  MOUNTED = 'm',
  BEFORE_UPDATE = 'bu',
  UPDATED = 'u',
  BEFORE_UNMOUNT = 'bum',
  UNMOUNTED = 'um',
  DEACTIVATED = 'da',
  ACTIVATED = 'a',
  RENDER_TRIGGERED = 'rtg',
  RENDER_TRACKED = 'rtc',
  ERROR_CAPTURED = 'ec',
  SERVER_PREFETCH = 'sp'
}

const createHook = (type: LifecycleHooks) => {
  // 利用闭包 target 保存钩子执行过程中的组件实例
  return (hook: () => void, target = currentInstance) => {
    // console.log(type, hook, target, 'hook')
    if (target) {
      // 当前钩子是运行在组件中的

      // 看当前钩子是否存放 发布订阅的思想
      const hooks = target[type] || (target[type] = [])

      // TODO 在执行函数内部需要保证实例正确（如果在生命周期内获取实例，直接push不一定能保证实例正确）
      const wrapHook = () => {
        setCurrentInstance(target) // 钩子执行前 矫正实例

        hook() // 执行钩子函数

        unsetCurrentInstance() // 钩子执行后 卸载实例
      }

      hooks.push(wrapHook)
    }
  }
}

// 生命周期钩子都是运行在组件中的
export const onBeforeMount = createHook(LifecycleHooks.BEFORE_MOUNT)
export const onMounted = createHook(LifecycleHooks.MOUNTED)
export const onBeforeUpdate = createHook(LifecycleHooks.BEFORE_UPDATE)
export const onUpdated = createHook(LifecycleHooks.UPDATED)

export function invokeArrayFns (fns: Function[], arg?: any) {
  for (let i = 0; i < fns.length; i++) {
    fns[i]()
  }
}
