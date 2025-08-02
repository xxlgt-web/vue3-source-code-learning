/**
 * 判断虚拟DOM的 children 类型
 * 采取 二进制 位运算
 *
 * 元素的内容是文本 标识为 1 | 8 = 9 （或运算）
 * 0001
 * 1000
 * 1001 就是 十进制的 9
 *
 * 判断这个虚拟DOM元素（shapeFlag为 9 -> 1001） 是否是文本(shapeFlag为 8 -> 1000) （与运算）
 * 9 -> 1001
 *      1000
 * 8 <- 1000
 */
export enum ShapeFlags {
  ELEMENT = 1, // 普通元素 1
  FUNCTIONAL_COMPONENT = 1 << 1, // 函数式组件 2
  STATEFUL_COMPONENT = 1 << 2, // 状态组件 4
  TEXT_CHILDREN = 1 << 3, // 孩子文本 8
  ARRAY_CHILDREN = 1 << 4, // 孩子数组 16
  SLOTS_CHILDREN = 1 << 5, // 孩子插槽 32
  TELEPORT = 1 << 6, // teleport组件 64
  SUSPENSE = 1 << 7, // suspense组件 128
  COMPONENT_SHOULD_KEEP_ALIVE = 1 << 8, //  256
  COMPONENT_KEPT_ALIVE = 1 << 9, // 512
  COMPONENT = ShapeFlags.STATEFUL_COMPONENT | ShapeFlags.FUNCTIONAL_COMPONENT
}
