import { isFunction, isObject } from '@my_vue/shared'
import { ReactiveEffect } from './reactiveEffect'
import { isReactive } from './reactive'
import { isRef } from './ref'

interface WatchOptions {
  deep?: boolean
  immediate?: boolean
  flush?: 'pre' | 'post' | 'sync'
}

export function watch (source, cb, options: WatchOptions = {}): Function {
  return doWatch(source, cb, options)
}

/**
 * watchEffect 等价于 ReactiveEffect
 * @param source 就是一个 getter
 * @param options 相关配置项
 * @returns 取消监听的方法
 */
export function watchEffect (source, options: WatchOptions = {}): Function {
  return doWatch(source, null, options)
}

const doWatch = (source, cb, { deep, immediate = false }: WatchOptions) => {
  // source 可能是一个函数，也可能是一个对象。最终是要将 source -> getter
  const reactiveGetter = source => traverse(source, deep === false ? 1 : void 0)

  // 参数归一化
  let getter
  if (isReactive(source)) {
    // 产生一个可以给 ReactiveEffect(getter, scheduler) 来使用的 getter，需要对这个对象进行取值操作，会关联当前的 reactiveEffect
    getter = () => reactiveGetter(source)
  } else if (isRef(source)) {
    getter = () => source.value
  } else if (isFunction(source)) {
    getter = source
  } else {
    throw new Error('watch source must be a reactive、ref、getter')
  }

  // watch 的清理函数
  let clean
  const onCleanup = (cleanup: Function) => {
    clean = () => {
      cleanup()
      clean = void 0
    }
  }

  let oldValue
  const job = () => {
    if (cb) {
      //   watch
      const newValue = effect.run()
      // 清除上次的回调
      if (clean) clean()

      cb(newValue, oldValue, onCleanup)
      oldValue = newValue
    } else {
      // watchEffect
      effect.run()
    }
  }
  const effect = new ReactiveEffect(getter, job)

  if (cb) {
    if (immediate) {
      job()
    } else {
      // 初始化执行一次
      oldValue = effect.run()
    }
  } else {
    // watchEffect
    effect.run()
  }

  // 取消监听的函数
  return () => {
    effect.stop()
  }
}

/**
 * 监听的数据源
 * @param source 数据源
 * @param depth 深度
 * @param currentDepth 当前遍历的深度
 * @param seen 已遍历的数据 防止出现嵌套对象
 * @description 遍历会触发每个属性的 get
 */
function traverse (source, depth: number, currentDepth = 0, seen = new Set()) {
  if (!isObject(source)) return source

  // 根据 deep 属性 查看是否为深度遍历
  if (depth) {
    if (currentDepth >= depth) {
      return source
    }

    currentDepth++
  }

  // 查看是否已遍历过
  if (seen.has(source)) return source

  for (const key in source) {
    traverse(source[key], depth, currentDepth, seen)
  }

  return source
}
