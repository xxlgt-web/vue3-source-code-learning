/* 
    序列：2, 3, 1, 5, 6, 8, 7, 9, 4
    递增子序列：2, 3, 5, 6, 7, 9

    方法：贪心算法求出最长递增子序列的个数，再通过追溯找到最长递增子序列
    贪心思路：
        1.初始以第一个为最有潜力的，他的前置节点为null
        2.往后遍历序列:
            如果当前节点潜力值不如序列中的元素，就补充在序列后面，并记录前置节点为当前序列的最后一个节点；
            如果当前节点潜力值大于序列中的元素，就需要替换序列中的元素，替换的这个元素是（序列中潜力值小于当前节点潜力值的元素中的最大潜力值元素），并继承替换元素的前置节点
    演示示例：
    2   2 的前面是 null
    2, 3    3 的前面是 2
    1, 3     1 的前面是 null
    1, 3, 5     5 的前面是 3
    1, 3, 5, 6     6 的前面是 5
    1, 3, 5, 6, 8     8 的前面是 6
    1, 3, 5, 6, 7     7 的前面是 6
    1, 3, 5, 6, 7, 9     9 的前面是 7
    1, 3, 4, 6, 7, 9     4 的前面是 3

    追溯：上述求的序列只有个数和最后一个元素是正确的，但具体序列是错误的，需要依据最后一个元素追溯找到最终序列
*/

/**
 * 求解最长递增子序列
 * @param arr 序列
 * @returns 最终的结果数组中存储的是最长递增子序列在 arr 中的索引
 * @example
 * arr = [4, 2, 3, 0]
 * getSequence(arr) // [1, 2]
 */
export function getSequence (arr: number[]) {
  const result = [0] // 初始化 arr[0] 对应的元素默认设置为最有潜力的元素
  const len = arr.length
  // 记录当前元素在最长子序列的排序中的前一个元素在 arr 中对应的 索引
  const p: Array<null | number> = new Array(len).fill(null) // 前驱节点列表

  for (let i = 0; i < len; i++) {
    const value = arr[i]

    // 针对Vue3中以 0 表示新增的元素
    if (value !== 0) {
      const last = result[result.length - 1] // 当前序列的最后一个元素在 arr 中的索引

      if (value > arr[last]) {
        p[i] = last
        result.push(i)
        continue
      }

      // 当遇到更小（潜力大）的数时，就在 result 中比它大的数据找出最小的那个数
      let start = 0
      let end = result.length - 1
      while (start < end) {
        const mid = Math.floor((start + end) / 2)
        if (arr[result[mid]] < value) {
          start = mid + 1
        } else {
          end = mid
        }
      }

      if (value < arr[result[start]]) {
        // 如果当前元素
        if (start > 0) {
          p[i] = result[start - 1]
        }
        result[start] = i
      }
    }
  }

  // 通过 result 最后一个元素 结合 p 追溯最长子序列
  let resLen = result.length
  let lastValue = result[resLen - 1]
  while (resLen-- > 0) {
    result[resLen] = lastValue
    lastValue = p[lastValue] // 获取当前元素的前驱元素（索引）
  }

  return result
}

const arr = [2, 3, 1, 5, 6, 8, 7, 9, 4]
const arr1 = [0, 8, 4, 12, 2, 10, 6, 14, 1, 9, 5, 13, 3, 11, 7, 15]
getSequence(arr)
