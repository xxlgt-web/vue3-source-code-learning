const person = {
  name: 'xiaoxiaolin',
  get allName () {
    return this.name + '-' + 'handsome'
  }
}

const personProxy = new Proxy(person, {
  get (target, key, receiver) {
    // receiver 是代理对象
    console.log('get', key)
    // return target[key] // 访问的是 person.name 不会触发 get

    return Reflect.get(target, key, receiver) // 访问的是 personProxy.name
  }
})

console.log(personProxy.allName)
