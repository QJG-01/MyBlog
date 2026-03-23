---
title: STL源码剖析（1/8）标准库与STL总览
published: 2026-03-17T23:58:00+08:00
tags:
  - C++
  - STL
  - 标准库
  - 模板库
  - 六大部件
category: STL
---
# STL源码剖析

## 一.C++标准库与标准模板库（STL）

### 1.1C++标准库

C++标准库本质上是一套“经过长期验证的通用能力集合”，覆盖字符串、容器、算法、I/O、并发、时间、内存管理等常见需求。  
它的意义不是“提供语法”，而是给工程实践提供可复用、可移植、可维护的基础组件。

- C++标准库的头文件不带副档名(.h)，例`#include<string>`

- 新式的C 头文件也不带副档名(.h),例如`#include<cstdio>`

- 新式的headers内的组件都封装于 namespace **"std"**

- STL属于C++标准库中的一部分

从使用层面看，`namespace std` 的核心价值是命名隔离：  
一方面避免业务代码和标准库符号冲突；另一方面让“哪些能力来自标准库”一目了然。  
这在大型项目中尤其重要，因为可读性和可维护性比“少写几个字符”更关键。

### 1.2标准模板库STL

- STL(Standard Template Library)特指的是六大部件:容器(Containers)，分配器(Allocators)，算法(Algorithms)，迭代器(Iterators)，适配器(Adapters)，仿函数(Functors)。

- 六大部件可以理解为“分工协作”的设计：
  - 容器负责“存什么、怎么存”；
  - 算法负责“怎么处理数据”；
  - 迭代器负责“算法如何访问容器元素”；
  - 分配器负责底层内存策略；
  - 适配器负责接口转换；
  - 仿函数负责可配置行为。

- 这种拆分带来的直接收益是**解耦**：算法通常不依赖具体容器类型，只依赖迭代器能力。  
  例如排序逻辑不需要关心底层是 `vector` 还是 `deque`，只要迭代器满足要求即可。

- STL六大部件的关系如下：

    ![image-20220607231736828.png](/images/notes/stl-source-analysis/image-20220607231736828.png)

```C++
#include <iostream>
#include <vector>
#include <algorithm>
#include <functional>
using namespace std;

int main() {
    int arr[] = {22, 41, 24, 90, 50};

    // 容器 + 分配器
    vector<int, allocator<int>> vc(arr, arr + 5);

    // 算法 + 迭代器 + 仿函数 + 适配器
    cout << count_if(vc.begin(), vc.end(),
                     not1(bind2nd(less<int>(), 40)))
         << '\n'; // 统计 >= 40 的元素个数

    return 0;
}
```

### 1.3本章小结

本章主要建立三件事：

1. C++标准库是大集合，STL是其中高频且核心的一块。
2. STL的价值不止“现成容器”，而在于一套可组合的抽象设计。
3. 后续阅读源码时，可优先按“容器 -> 迭代器 -> 算法 -> 适配器/仿函数”的顺序理解，这样最容易抓住主线。

