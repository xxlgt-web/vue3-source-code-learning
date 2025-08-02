/* 
    全量 diff：采用双端指针法
    复用 [0, start) (oldEnd, oldChildren.length)
    移除 [start, oldEnd]
    插入 [start, newEnd]

    分类：
      1.头部相同 
      a,b,c = 3
      a,b,d,e = 4
      start = 2 oldEnd = 2  [0, 2) (2, 3)
      start = 2 newEnd = 3  [2, 2] [2, 3]

      2.尾部相同
      a,b,c = 3
      d,e,b,c = 4
      start = 0 oldEnd = 0  [0, 0) (0, 3)
      start = 0 newEnd = 1  [0, 0] [0, 1]

      3.增加元素
      a,b
      a,b,c
      [0, 2) (2, 2)
      [2, 2] [2, 2]

      b,c
      a,b,c
      [0, 0) (-1, 3)
      [0, -1] [0, 0]

      4.删除元素
      a,b,c
      a,b
      [0, 2) (2, 3)
      [2, 2] [2, 1]

      a,b,c
      b,c
      [0, 0) (0, 3)
      [0, 0] [0, -1]
      

      5.乱序
      a,b, c,d,e,f, g,h = 8
      a,b, f,d,e,c,i, g,h = 9
      start = 2 oldEnd = 5 [0, 2) (5, 8)
      start = 2 newEnd = 6 [2, 5] [2, 
  */

function isSameVNode(oldVNode, newVNode) {
  return oldVNode === newVNode;
}

const patchKeyedChildren = (oldChildren, newChildren, el) => {
  let start = 0;
  let oldEnd = oldChildren.length - 1;
  let newEnd = newChildren.length - 1;

  /* 
    全量 diff：采用双端指针法
      复用 [0, start) (oldEnd, oldChildren.length)
      移除 [start, oldEnd]
      插入 [start, newEnd]
  */

  // 左指针
  for (; start < oldChildren.length; start++) {
    if (isSameVNode(oldChildren[start], newChildren[start])) {
      // // 递归比较
      // patchKeyedChildren(oldChildren[start], newChildren[start]);
    } else {
      break;
    }
  }

  // 右指针
  for (; oldEnd > 0; oldEnd--, newEnd--) {
    if (isSameVNode(oldChildren[oldEnd], newChildren[newEnd])) {
      // // 递归比较
      // patchKeyedChildren(oldChildren[oldEnd], newChildren[newEnd]);
    } else {
      break;
    }
  }

  // console.log("start:", start);
  // console.log("oldEnd:", oldEnd);
  // console.log("start:", start);
  // console.log("newEnd:", newEnd);
  console.log(
    "复用元素：:",
    oldChildren.slice(0, start),
    oldChildren.slice(oldEnd + 1, oldChildren.length)
  );
  console.log("删除元素：:", oldChildren.slice(start, oldEnd + 1));
  console.log("新增元素：:", newChildren.slice(start, newEnd + 1));
};

// const oldChildren = [1, 2, 3];
// const newChildren = [1, 2, 4, 5];

// const oldChildren = [1, 2, 3];
// const newChildren = [4, 5, 2, 3];

const oldChildren = [1, 2, 3, 4, 5, 6, 7, 8];
const newChildren = [1, 2, 4, 5, 2, 3, 11, 10, 7, 8];

patchKeyedChildren(oldChildren, newChildren);
