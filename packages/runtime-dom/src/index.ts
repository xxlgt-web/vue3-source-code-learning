import { createRenderer } from '@my_vue/runtime-core'

import { nodeOpt } from './nodeOpt'
import { patchProp } from './patchProp'

export const rendererOptions = {
  patchProp,
  ...nodeOpt
}

// 那个内置的渲染器
export const render = createRenderer(rendererOptions).render
export * from '@my_vue/runtime-core'
