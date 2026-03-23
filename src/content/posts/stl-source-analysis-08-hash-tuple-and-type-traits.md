---
title: STL源码剖析（8/8）Hash、tuple与type_traits
published: 2026-03-17T23:51:00+08:00
tags:
  - C++
  - STL
  - hash
  - tuple
  - type_traits
category: STL
---
## 七.标准库的其它应用（STL以外的引用）

### 7.1Hash Function

> **当使用hash_table作为底层的容器时，需要根据哈希函数计算出hash code。而不同类型的元素调用的哈希函数都不尽相同，其中标准库通过模板特化的形式实现了基本类型的哈希函数，除了基本函数外，标准库也提供了一个万能的hashFunction，用来给用户自定义的类使用。**

#### 7.1.1设计自定义类的哈希函数的三种方式

1. 构建一个函数来作为哈希函数。

![image-20220613231245993.png](/images/notes/stl-source-analysis/image-20220613231245993.png)

​	2.构建一个函数对象（仿函数）

![image-20220613231633236.png](/images/notes/stl-source-analysis/image-20220613231633236.png)

​	3.以struct hash偏特化形式实现Hash Function

![image-20220613232227075.png](/images/notes/stl-source-analysis/image-20220613232227075.png)

#### 7.1.2累加成员变量的哈希值作为类的HashFunction

![image-20220613232707021.png](/images/notes/stl-source-analysis/image-20220613232707021.png)

#### 7.1.3标准库提供的一个万用的Hash Function

> **`hash_val(const Types&... args)`**

**主要依靠variadic templates类模板参数来实现**

![image-20220613235112103.png](/images/notes/stl-source-analysis/image-20220613235112103.png)

### 7.2tuple元组

#### 7.2.1tuple的概念

1. tuple是一个能够将一个或多个不同类型的元素打包在一个对象中的对象，类似于pair对组。

2. tuple没有直接指定数据成员，它是一个类模板，按照模板参数的传递的顺序来指定数据成员。

#### 7.2.2tuple的实现

> **利用variadic templates可变模板参数来实现。**

![image-20220614162516923.png](/images/notes/stl-source-analysis/image-20220614162516923.png)

#### 7.2.3tuple的用例

![image-20220614163824099.png](/images/notes/stl-source-analysis/image-20220614163824099.png)

### 7.3type_traits

#### 7.3.1type_traits的概念

1. C++11后引入的概念type_traits，即类型萃取，是用来获取类型的。

2. 它定义了一系列的类模板，使得使用者可以用来在编译期判断一个类型的属性，对给定类型进行一些操作来获得另一种特地类型，判断类型间的关系等，主要应用在模板编程中。

3. type_traits可以分为三大类：

    4. 辅助基类：主要使用的是true_type和false_type类，是type_traits的基类,用来表示一个是或否的状态。

    5. 类型萃取类：用来获取一个类的关联类型(这个类的特征),这些关联类型都是用true_type和false_type来进行是或否的判断。

    6. 类型转换类：将一个类型转化成一种新类型。例如为该类型添加一个const或者是取出volatile等。

    ![image-20220614185525191.png](/images/notes/stl-source-analysis/image-20220614185525191.png)

#### 7.3.2C++11后标准库提供的type_traits

> **不需要我们特化出一个自定义类的类型type_traits**<Xx>**,直接使用标准库提供的type_traits即可。**

举例使用：以下使用都是返回一个true或false。

`is_void<T>::value`：表示T是否是一个void类型。

`is_intergral<T>::value`：表示T是否是一个整数形式。

`is_pointer<T>::value`：表示T是否是一个指针

`_has_trivial_constructor<T>::value`:表示这个类T是否有一个不重要的构造函数(若用的是默认构造函数，则表示这个类_has_trivial_constructor=true)

![image-20220614185724893.png](/images/notes/stl-source-analysis/image-20220614185724893.png)

![image-20220614185742743.png](/images/notes/stl-source-analysis/image-20220614185742743.png)

#### 7.3.3各种type_traits的实现

#### 7.3.3.1is_void

![image-20220614192035902.png](/images/notes/stl-source-analysis/image-20220614192035902.png)

#### 7.3.4is_intergral

![image-20220614192708727.png](/images/notes/stl-source-analysis/image-20220614192708727.png)

> 部分复杂的type_traits比如is_class,is_union,is_enum,is_pod等无法在标准库源代码中找到具体实现。

![image-20220614192905368.png](/images/notes/stl-source-analysis/image-20220614192905368.png)




