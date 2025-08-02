// 这个文件会帮我们打包 packages 下的模块，最终打包出 js 文件

// node dev.js 要打包的名字 -f 打包的模式

import minimist from 'minimist'
// esbuild 主要是开发时的打包工具 —— 编译时
import esbuild from 'esbuild'
import {createRequire} from 'node:module'
import {dirname, resolve} from 'node:path'
import {fileURLToPath} from 'node:url'

const __filename = fileURLToPath(import.meta.url) // 获取当前文件的绝对路径 file  file: -> url
const __dirname = dirname(__filename) // 获取当前文件的文件夹路径
const require = createRequire(import.meta.url)

// node 中的命令行参数通过 process.argv 获取
const args = minimist(process.argv.slice(2))  // node scripts/dev.js reactivity -f esm
console.log(args)

const target = args._[0] || 'reactivity' // 打包哪个项目
const format = args.f || args.format || 'iife' // 打包后的模块规范

// node 中的 esm 模块没有 __dirname
// 入口文件 根据命令行提供的路径来进行解析
const entry = resolve(__dirname, `../packages/${target}/src/index.ts`)
const pkg = require(`../packages/${target}/package.json`)

esbuild
    .context({
        entryPoints: [entry], // 入口文件
        outfile: resolve(
            __dirname,
            `../packages/${target}/dist/${target}.${
                format === 'esm' ? 'js' : format === 'cjs' ? 'cjs' : 'global.js'
            }`
        ), // 出口文件
        format: format, // 模块规范 iife cjs esm  iife格式打包出来是一个立即执行函数
        bundle: true, // 打包
        sourcemap: true, // 生成 sourcemap 文件
        platform: 'browser', // 平台
        globalName: pkg.buildOptions?.name // 全局变量名称
    })
    .then(ctx => {
        console.log('start dev')

        return ctx.watch() // 监控入口文件持续进行打包处理
    })
