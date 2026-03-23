---
title: STL源码剖析（5/8）分配器与内存池
published: 2026-03-17T23:54:00+08:00
tags:
  - C++
  - STL
  - 分配器
  - 内存管理
  - 内存池
category: STL
---
## 三.分配器

### 3.1分配器的基本概念

- 分配器是STL六大部件之一，用来为容器分配内存空间。

- 容器生成时要传入的第二个模板参数，就是分配器allocator,如下图所示

![image-20220609012917181.png](/images/notes/stl-source-analysis/image-20220609012917181.png)

### 3.2分配器的两个主要函数

#### 3.2.1allocate和deallocate

1. **allocate**：分配内存，底层是在调用**C++的new**操作符,而new底层其实是在调用**C语言的malloc**来分配内存。

2. **deallocate**：回收内存，底层是在调用**C++的delete**操作符，而delete操作符底层是在调用**C语言的free**来回收内存。

![image-20220609013059574.png](/images/notes/stl-source-analysis/image-20220609013059574.png)

#### 3.2.2operator new()函数的底层实现

![image-20220609014512958.png](/images/notes/stl-source-analysis/image-20220609014512958.png)

### 3.3额外的分配器之_pool_alloc(内存池)

- 如下图，该alloc中由一个长度为16的链表组成，第0个链表每份内存段大小为8个字节，后面以8的倍数依次增加，最终最后一条链表每一段提供128字节的内存。

- 每一条链表下的内存段都是由malloc分配，一次分配很大一份内存，然后分割成一段一段的8的整数倍字节的内存空间，并以单链表的形式将一段一段的内存连接起来。

    > **因为malloc会一次性分配很大份内存，所以额外开销占比小，内存利用率高。**

    ![image-20220609015747744.png](/images/notes/stl-source-analysis/image-20220609015747744.png)

![image-20220609015825487.png](/images/notes/stl-source-analysis/image-20220609015825487.png)

### 3.4各个分配器的大小

![image-20220609170108701.png](/images/notes/stl-source-analysis/image-20220609170108701.png)


