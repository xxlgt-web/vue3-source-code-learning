import { ref } from '@my_vue/reactivity'
import { isFunction } from '@my_vue/shared'
import { h } from './h'

export type AsyncComponentResolveResult<T = any> = T | { default: T } // es modules

export type AsyncComponentLoader<T = any> = () => Promise<
  AsyncComponentResolveResult<T>
>

export interface AsyncComponentOptions<T = any> {
  loader: AsyncComponentLoader<T>
  loadingComponent?: any
  errorComponent?: any
  delay?: number
  timeout?: number
  onError?: (
    error: Error,
    retry: () => void,
    fail: () => void,
    attempts: number
  ) => any
}

export function defineAsyncComponent (
  source: AsyncComponentOptions | AsyncComponentLoader
) {
  if (isFunction(source)) {
    source = { loader: source as AsyncComponentLoader }
  }

  const {
    loader,
    delay = 200,
    loadingComponent,
    errorComponent,
    // hydrate: hydrateStrategy,
    timeout, // undefined = never times out
    // suspensible = true,
    onError: useOnError
  } = source as AsyncComponentOptions

  return {
    setup () {
      const loaded = ref(false) // 加载组件标识
      const error = ref(false) // 超时
      const loading = ref(false) // loading组件标识

      let resolvedComp = null // 加载成功的组件

      let loadingTimer = null
      loadingTimer = setTimeout(() => {
        loading.value = true
      }, delay)

      let attempts = 0
      function loadFunc () {
        attempts++

        return loader().catch(err => {
          if (useOnError) {
            return new Promise((resolve, reject) => {
              const retry = () => resolve(loadFunc())
              const fail = () => reject(err)
              useOnError(err, retry, fail, attempts) // 外部手动处理异常
            })
          } else {
            throw err // 将错误传递出去
          }
        })
      }

      loadFunc()
        .then(comp => {
          resolvedComp = comp
          loaded.value = true
        })
        .then(err => {
          error.value = err
        })
        .finally(() => {
          // 状态变化完后 清除 loading
          loading.value = false
          clearTimeout(loadingTimer)
        })

      if (timeout) {
        setTimeout(() => {
          error.value = true
          throw new Error('组件加载给定的超时时间了')
        }, timeout)
      }

      const placeholder = h('div') // 占位

      // render 函数
      return () => {
        if (loaded.value) {
          // 成功
          return h(resolvedComp)
        } else if (error.value && errorComponent) {
          // 失败
          return h(errorComponent)
        } else if (loading.value && loadingComponent) {
          // loading
          return h(loadingComponent)
        } else {
          return placeholder
        }
      }
    }
  }
}
