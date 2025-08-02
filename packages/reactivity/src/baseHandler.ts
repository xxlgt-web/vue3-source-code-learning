import { isObject } from "@my_vue/shared";
import { track, trigger } from "./reactiveEffect";
import { reactive } from "./reactive";
import { ReactiveFlags } from "./constants";

export const mutableHandlers: ProxyHandler<any> = {
  get(target, key, receiver) {
    // receiver 是代理对象
    if (key === ReactiveFlags.IS_REACTIVE) {
      return true;
    }

    // 当取值的时候 应该让响应式属性 和 effect 映射关联起来

    //  依赖收集
    track(target, key); // 收集这个对象上的这个属性,和 effect 关联在一起

    let res = Reflect.get(target, key, receiver);
    // 当取值还为一个对象时，就对该对象也进行代理 —— 深度代理 懒代理
    if (isObject(res)) {
      res = reactive(res);
    }

    return res;
  },
  set(target, key, value, receiver) {
    //   找到对应的属性 让对应的 effect 触发更新

    let oldValue = target[key];

    let result = Reflect.set(target, key, value, receiver);

    if (oldValue !== value) {
      //    派发更新
      trigger(target, key, value, oldValue);
    }

    return result;
  },
};
