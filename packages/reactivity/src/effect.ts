import { DirtyLevels } from './constants'
import { type DepMap, ReactiveEffect } from './reactiveEffect'

interface EffectRunner extends Function {
  effect: ReactiveEffect
}
type EffectOptions = {
  scheduler?: Function
}
/**
 * 副作用
 * @param fn 回调函数
 * @param options 其余配置项
 * @returns 副作用 执行函数
 */
export function effect (fn: Function, options?: EffectOptions) {
  // 创建一个响应式的 effect 数据变化时重新执行

  // 创建一个effect，只要依赖的属性变化了，就要执行回调
  const _effect = new ReactiveEffect(fn, () => {
    _effect.run()
  })

  _effect.run() // 初始化执行一次 fn

  if (options) {
    Object.assign(_effect, options) // 将用户传递的配置项，覆盖内置的
  }

  const runner: EffectRunner = _effect.run.bind(_effect)
  runner.effect = _effect // 将 effect 挂载到 runner上，方便外层调用

  return runner
}

/**
 * 清理 副作用 与  对应 key 的 依赖
 * @param dep 当前 key 对应的依赖
 * @param effect key 关联的副作用
 */
export function cleanDepEffect (dep: DepMap, effect: ReactiveEffect) {
  // 清理当前 key 关联的副作用
  dep.delete(effect)

  if (dep.size === 0) {
    // 如果当前 key 没有关联的副作用，对应的 target 就清理掉该 key 对应的 DepMap
    dep.cleanup()
  }
}

/**
 * 双向收集 effect 和 dep
 * @param effect 当前的副作用 effect
 * @param dep 当前 key 对应的依赖 DepMap
 */
export function trackEffect (effect: ReactiveEffect, dep: DepMap) {
  // 需要重新的去收集依赖，将不需要的移除掉

  /*
    如果当前访问的 key 没有添加自身所在的副作用，那么就添加到里面
    如果已经收集过了，就不需要再收集了
  */
  if (dep.get(effect) !== effect._trackId) {
    dep.set(effect, effect._trackId)

    const oldDep = effect.deps[effect._depsLength]
    /* 
      若上次这个位置的存的 DepMap(key) 和本次的 DepMap(key) 不一致，那么就清理掉老的 DepMap(key)
      始终以最新 副作用 中响应式数据为准
        例如（同一个effect）：
          第一次 副作用 执行 涉及到了 {showName, name} 那么 effect.deps为 {showName, namenjkmnm}
          第二次 副作用 执行 涉及到了 {showName, age} 没有涉及 name 了 那么此时的 oldDep 为 name，dep 为 age，因此就要清理掉 name，重新添加 age。最终 effect.deps为 {showName, age}

      ! 没有优化到极致，还是有性能的浪费 可忽略
          假设：第一次 effect.deps为 {showName, name} 第二次 effect.deps为 {age, showName}
    */
    if (oldDep !== dep) {
      if (oldDep) {
        // 删除掉老的
        cleanDepEffect(oldDep, effect)
      }

      // 永远按照本次最新的来存放
      effect.deps[effect._depsLength] = dep
    }

    // 更新当前 副作用 的依赖个数
    effect._depsLength++
  } else {
    // console.log(dep.name, "该依赖已经收集过了");
  }

  /* 
  // 未做依赖清理
  dep.set(effect, effect._trackId);

  // 还需要让 effect 和 dep 建立关系
  effect.deps[effect._depsLength++] = dep;
   */
}

/**
 * 派发副作用回调函数的执行
 * @param dep 存放副作用函数的映射表
 */
export function triggerEffects (dep: Map<ReactiveEffect, number>) {
  for (const effect of dep.keys()) {
    // 若当前这个值是不脏的，但是触发更新需要其变成脏值
    if (effect._dirtyLevel < DirtyLevels.Dirty) {
      effect._dirtyLevel = DirtyLevels.Dirty
    }

    if (!effect._running && effect.scheduler) {
      effect.scheduler() // effect -> run
    }
  }
}
