import { isFunction } from "@my_vue/shared";
import { type DepMap, ReactiveEffect, trigger } from "./reactiveEffect";
import { trackRef, triggerRef } from "./ref";

export type ComputedGetter<T> = (oldValue?: T) => T;
export type ComputedSetter<T> = (newValue: T) => void;

export interface WritableComputedOptions<T, S = T> {
  get: ComputedGetter<T>;
  set: ComputedSetter<S>;
}

export function computed<T>(getter: ComputedGetter<T>): ComputedRefImpl;
export function computed<T>(
  options: WritableComputedOptions<T>
): ComputedRefImpl;
export function computed<T>(
  getterOrOptions: ComputedGetter<T> | WritableComputedOptions<T>
) {
  const isGetter = isFunction(getterOrOptions);

  let getter: ComputedGetter<T>;
  let setter: ComputedSetter<T>;
  if (isGetter) {
    getter = getterOrOptions as ComputedGetter<T>;
    setter = () => {};
  } else {
    getter = (getterOrOptions as WritableComputedOptions<T>).get;
    setter = (getterOrOptions as WritableComputedOptions<T>).set;
  }

  return new ComputedRefImpl(getter, setter);
}

/**
 * 计算属性的实现
 * @description
 * computed 返回的值是 getter 计算出来的，本身是不可变的，也就是说 setter 也不能影响自己
 * 1. getter 是一个具备 缓存 能力的 effect
 * 2. setter 是一个调度函数 scheduler
 */
class ComputedRefImpl {
  public _value: any; // 缓存结果

  public effect: ReactiveEffect; // computed effect
  public dep: DepMap; // 缓存getter函数中所有依赖

  constructor(getter, public setter) {
    // 创建一个 effect 通过 ReactiveEffect.dirty 来判断当前计算属性是否需要重新计算
    this.effect = new ReactiveEffect(
      () => getter(this._value), // fn
      () => {
        // 计算属性依赖的值变化了，我们就应该重新触发渲染
        triggerRef(this); //// 依赖的属性变化后需要触发重新渲染，还需要将 dirty 设置为 true
      }, // scheduler
      "computed-effect"
    );
  }

  get value() {
    /* 
      让计算属性收集对应的依赖
      1. 当用户取值的时候, 判断脏值，会执行 effect.run()，会触发 getter，
    */

    if (this.effect.dirty) {
      // 默认取值一定是脏的，将值缓存到 _value 上
      this._value = this.effect.run();

      // 如果当前在 effect 中访问了计算属性，计算属性就需要与这个 effect 建立依赖关系
      trackRef(this);
    }

    return this._value;
  }

  set value(v) {
    this.setter(v);
  }
}
