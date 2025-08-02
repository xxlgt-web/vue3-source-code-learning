import { ShapeFlags } from '@my_vue/shared'
import { VNode } from './vnode'

export type Slot<T extends any = any> = (...args: T[]) => VNode[]

export type Slots = {
  [name: string]: Slot | undefined
}

export const initSlots = (instance, children) => {
  if (instance.vnode.shapeFlag & ShapeFlags.SLOTS_CHILDREN) {
    instance.slots = children
  } else {
    instance.slots = {}
  }
}

export const updateSlots = (instance, children: Slots) => {
  assignSlots(instance.slots, children)
}

const assignSlots = (slots: Slots, children: Slots) => {
  for (const key in children) {
    slots[key] = children[key]
  }
}
