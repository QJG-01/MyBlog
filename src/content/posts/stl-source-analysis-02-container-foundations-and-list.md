---
title: STL源码剖析（2/8）容器基础、list与迭代器原则
published: 2026-03-17T23:57:00+08:00
tags:
  - C++
  - STL
  - 容器
  - list
  - 迭代器
category: STL
---
## 二.容器

### 2.1容器区间：“前闭后开”区间

![image-20220607232941497.png](/images/notes/stl-source-analysis/image-20220607232941497.png)

### 2.2容器结构与分类

![image-20220608003809858.png](/images/notes/stl-source-analysis/image-20220608003809858.png)

**2.2.1Sequence Containers:序列式容器**

**这些容器存入数据时数据间都会保持一定的顺序。**

1. Array:数组，C++11后新添加的容器，生成的Array容器的容量是不变的，无法进行扩充。

2. Vector:动态数组，从容器尾部添加元素，容量不够时，系统会查找一个新的空间，该空间大小为旧容量大小的两倍，然后把旧内存空间中的数据移动到新的内存空间中。

3. Deque：双端数组，可以快速从容器头部和尾部添加元素，它由一段一段的定量连续空间组成的，这段连续空间称为缓冲区(buffer)，它的内部有一个中控器，由一小块连续空间组成，其中都每一个元素都是一个指针，一个指针指向一段缓冲区的首地址。从而起到了维护的作用，使得deque像一片连续的内存空间。当容器需要扩大容量时，会对插入数据的那一边分配一个缓冲区大小的内存空间。

4. List：双向链表，非连续存储，一般可以对头尾部进行插

5. Forwar-List: 单链表，非连续存储，迭代器只能单向移动

**2.2.2Associative Containers: 关联式容器**

**这些容器存入数据时不会保持相对的顺序，能够对数据进行快速查找。**

1. Set/Multiset:集合， 所有元素在插入时都会被自动排序，底层由红黑树实现。

2. Map/Multimap: 映射，所有元素都是pair对组，key值和value值一一对应。

3. Unordered_Set/Multiset: 哈希Set,底层由哈希表构成，元素不会被自动排序，但是查找元素速度达到常数时间。

4. Unordered_Map/Multimap:哈希Map,底层由哈希表构成，元素不会被自动排序，但是查找元素速度达到常数时间。

![image-20220609170220823.png](/images/notes/stl-source-analysis/image-20220609170220823.png)

- 不同版本的编译器容器的实现方式也不大相同，不同版本相同容器所占的大小也就不同。

### 2.3list容器

#### 2.3.1GNC2.9版本的list

#### 2.3.1.1list实现原理

![image-20220609171542229.png](/images/notes/stl-source-analysis/image-20220609171542229.png)

1. list实现上其实是一个**环形**的双向链表，其中最尾端的list是一个空白结点，是为了符合容器的左闭右开区间的规则。

2. **唯一**的成员变量_list_node结点，包含前向指针**next**，后向指针**prev**，存储的数据**data**。

3. 还定义了一些相关联的类型，其中就包含专门处理list容器的迭代器**_list_iterator**

​

#### 2.3.1.2list容器里使用的迭代器_list_iterator

![image-20220609174850770.png](/images/notes/stl-source-analysis/image-20220609174850770%201.png)

> **List容器存放数据的地址是非连续的，不能简单的使用指针来作为list容器的迭代器，需要定义一个专门针对于list容器的类迭代器**

- list容器的迭代器是一个模板类，里面记录了唯一的成员变量**_list_node* node**，即一个指针。

- 迭代器还定义了多个相关联的类型，比如指向数据的类型**value_type**,指向数据的类型指针**pointer**，引用**reference**，代表当前迭代器类型的**iterator_category**。

- 为了包含指针的一些特性，迭代器还需要重载指针常用的一些操作符，比如 ***，->，++，--**...等。

- 所以，迭代器可以看成是一个泛化的指针。

**下图为 ()和->()操作符的具体原理：*

![image-20220609180035108.png](/images/notes/stl-source-analysis/image-20220609180035108.png)

- 当是一个类进行->操作时，例如迭代器进行->操作，执行玩该函数后，编译器会的**再次执行->**操作，直到返回到的是一个类型指针,此时再用->便可以访问指针指向数据的成员变量和成员函数了。

#### 2.3.2GNC4.9版本下的list

#### 2.3.2.1迭代器的变化

![image-20220609183815952.png](/images/notes/stl-source-analysis/image-20220609183815952.png)

​	

#### 2.3.2.2list容器实现的变化

- list容器的实现变得更加复杂，容器本身，以及容器存放的结点都存在着父子类关系。

![image-20220609184302064.png](/images/notes/stl-source-analysis/image-20220609184302064.png)

#### 2.3.3GN4.9下forward_list的实现

- 和list唯一不同就是forward_list是单链表，每个结点只有一个指针，因此迭代器也只支持单向访问

![image-20220610011829597.png](/images/notes/stl-source-analysis/image-20220610011829597.png)

### 2.4迭代器Iterator应该遵循的原则

#### 2.4.1需要遵循的原则及原因

​	**原则：Iterator必须提供5中相关联的类型(associated types)。**

![image-20220609185427389.png](/images/notes/stl-source-analysis/image-20220609185427389.png)

​	**原因：由六大部件的关系中可以看出，迭代器属于算法和容器之间沟通的桥梁，算法通过调用迭代器来访问容器中的元素，而算法也需要知道使用的迭代器的基本信息,比如迭代器的类别，指向的数据类型，迭代器间的距离等，通过获取这些数据来进行计算或者是判断应该执行哪一个函数。**

![image-20220609185004979.png](/images/notes/stl-source-analysis/image-20220609185004979.png)

#### 2.4.2Iterator Traits

​	如上文所示，当使用的iterator不是一个class时，而是一个普通的指针(退化的iterator),那么便无法在类里定义相关联的信息提供给算法。如何处理非class的iterator呢，因此便有了Iterator Traits。

terator Traits就是用来解决这类问题的，它属于算法和迭代器之间的**中间层**。基于**模板偏特化的原理**，它能够对属于class的iterator和不属于class的iterator分别进行处理判断。

如下图所示

![image-20220609191035645.png](/images/notes/stl-source-analysis/image-20220609191035645.png)

#### 2.4.3完整的Iterator Traits的实现

![image-20220609191235993.png](/images/notes/stl-source-analysis/image-20220609191235993.png)

#### 2.4.4各式各样的Traits

除了iterator_Traits外，还存在着许多其它的Traits,比如type traits,char traits, allocator traits,pointer traits等等。


