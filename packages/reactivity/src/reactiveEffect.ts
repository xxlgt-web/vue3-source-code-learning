import { DirtyLevels } from './constants'
import { cleanDepEffect, trackEffect, triggerEffects } from './effect'

/**
 * 副作用 执行前的清理函数
 * @param effect 要清理的副作用
 */
function preCleanEffect (effect: ReactiveEffect) {
  // 为了清理掉当前副作用关联的 target 下的 所有 key 的 DepMap —— 在postCleanEffects中执行
  effect._depsLength = 0

  // 当前的 effect 重新执行了
  effect._trackId++ // 每次执行effect，_trackId都要 +1，如果当前effect中触发了多次的track，对于这同一批次的track，_trackId 就是相同的
}

/**
 * 副作用 执行后的清理函数
 * @param effect 要清理的副作用
 * @description
 * 上一次副作用：{name, age, hobby, ...}
 * 当前的副作用：{name, age}
 */
function postCleanEffects (effect: ReactiveEffect) {
  if (effect.deps.length > effect._depsLength) {
    for (let i = effect._depsLength; i < effect.deps.length; i++) {
      cleanDepEffect(effect.deps[i], effect) // 1.删除映射表中对应的 effect
    }

    effect.deps.length = effect._depsLength // 2.更新依赖列表的长度，以达到清除 effect 中后面没用的依赖
  }
}

/** 标识 响应式数据 的变化是否在 副作用 中 */
export let activeEffect: ReactiveEffect | undefined

export class ReactiveEffect {
  /**
   * 副作用的唯一标识 —— 主要是为了区别副作用前后关联的响应式数据（effect需要追踪最新响应式数据）
   * @description 每一次副作用的执行，都表示当前这个副作用变化了
   */
  _trackId = 0
  _depsLength = 0 // 依赖的个数
  _running = 0 // 标识当前 effect 是否正在执行 0 表示没有运行
  _dirtyLevel = DirtyLevels.Dirty // 默认是脏值

  deps: DepMap[] = [] // 记录存放的依赖

  public active = true // 创建的 effect 是响应式的
  /**
   * 创建一个响应式的副作用 数据变化时重新执行
   * @param fn 用户编写的函数
   * @param scheduler 调度函数
   * @description 如果fn中依赖的属性发生变化了，就执行调度函数 -> run()
   */
  constructor (
    public fn: Function,
    public scheduler: Function,
    public reactiveEffectMark = 'reactive-effect'
  ) {}

  run () {
    // console.log('runner')
    this._dirtyLevel = DirtyLevels.NoDirty // 每次运行过后 effect 就不是脏值了

    // 不是激活的 执行后 什么都不做
    if (!this.active) {
      return this.fn()
    }

    let lastEffect = activeEffect

    try {
      activeEffect = this

      // 副作用执行前，需要将上一次的依赖清空
      preCleanEffect(this)
      this._running++

      // 如果是激活的，就要进行依赖收集
      return this.fn()
    } finally {
      this._running--
      // 清理多余的 副作用
      postCleanEffects(this)
      activeEffect = lastEffect
    }
  }

  public get dirty () {
    return this._dirtyLevel === DirtyLevels.Dirty
  }
  public set dirty (value: boolean) {
    this._dirtyLevel = value ? DirtyLevels.Dirty : DirtyLevels.NoDirty
  }

  /** 销毁副作用 */
  stop () {
    if (this.active) {
      this.active = false
      // 清除该副作用的所有依赖
      preCleanEffect(this)
      postCleanEffects(this)
    }
  }
}

export interface DepMap extends Map<ReactiveEffect, number> {
  cleanup: Function
  name?: string | Symbol
}
/**
 * 创建 target 中 key 的依赖映射表
 * @param cleanup 清理函数
 * @param key 自动义 Map 的标识
 */
export const createDep = (cleanup: Function, key: string | Symbol): DepMap => {
  const dep = new Map() as any
  dep.cleanup = cleanup // 设置了一个清理函数
  dep.name = key // 自定义一个属性，标识该映射表是为哪个属性服务的
  return dep
}

/** 存放依赖收集的关系 */
const targetMap = new WeakMap()

/**
 * 依赖收集
 * @param target 对应的响应式数据
 * @param key 对象的哪个键值触发了依赖收集
 */
export function track (target: object, key: string | symbol) {
  /* 
    activeEffect 
        这个属性存在 表示属性的访问是在 副作用 中进行的
        如果不存在 表示这个属性不是在 副作用 中访问的，不需要进行依赖收集
  */

  if (activeEffect) {
    let depsMap = targetMap.get(target) // 获取该对象对应的依赖收集器

    if (!depsMap) {
      targetMap.set(target, (depsMap = new Map()))
    }

    /** target 中 key 的依赖*/
    let dep: DepMap | undefined = depsMap.get(key)

    if (!dep) {
      depsMap.set(
        key,
        (dep = createDep(() => {
          depsMap.delete(key)
        }, key)) // 后面用于清理不需要的属性
      )
    }

    // 将当前的 副作用 添加到该 key 的 dep（依赖映射表） 中，后续可以根据 对应key 的变化触发 dep 中的 副作用
    trackEffect(activeEffect, dep)

    // console.log("依赖收集完的targetMap", targetMap, key);
  }
}

/**
 * 派发更新
 * @param target 对象
 * @param key 对应的键值
 * @param newValue 新值
 * @param oldValue 旧值
 */
export function trigger (
  target: object,
  key: string | symbol,
  newValue: any,
  oldValue: any
) {
  // 依赖收集器里面找该对象的依赖
  const depsMap = targetMap.get(target)
  if (!depsMap) return

  const dep = depsMap.get(key)
  if (dep) {
    // 触发更新
    triggerEffects(dep)
  }
}

/* 
    effect(() => {
        console.log(state.name)

        effect(() => {
            console.log(state.name)
        })

        console.log(state.age)
    })
    
    依赖收集结果
    Map: {
        target: {
            属性,
            Map:{ effect, effect, ...},
            ...
        }
    }
  
      "{ name: 'xiaoxiaolin', age: 25 }": {
          name: {
           effect: effect_id,
           effect: effect_id
         },
          age: { 
            effect: effect_id 
          }
      },
      ...
*/
