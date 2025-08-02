const queue: Function[] = [] // 任务队列
let isFlushing = false // 是否正在执行任务
const resolvePromise = Promise.resolve()

// 如果同时在一个组件中更新多个状态, job肯定是同一个
// 同时开启一个异步任务
export function queueJob (job: Function) {
  if (!queue.includes(job)) {
    // 去重同名任务
    queue.push(job) // 任务入队列
  }

  if (!isFlushing) {
    isFlushing = true

    resolvePromise.then(() => {
      isFlushing = false

      // 防止在执行过程中 queue 中有新的任务进来，并清空队列
      const copy = queue.slice(0) // 先拷贝再执行
      queue.length = 0

      // 执行当前队列的任务
      copy.forEach(j => j())
      copy.length = 0 // 执行完后释放空间
    })
  }
}

// 通过事件循环的机制,延迟更新操作,将更新操作放到了微队列中执行
