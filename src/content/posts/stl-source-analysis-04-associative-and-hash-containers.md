---
title: STL源码剖析（4/8）关联式容器与哈希容器
published: 2026-03-17T23:55:00+08:00
tags:
  - C++
  - STL
  - 关联容器
  - 红黑树
  - 哈希表
category: STL
---
## 2.9关联式容器

### 2.9.1rb_tree红黑树

> **set和map容器底层就是由红黑树实现的**

1. Red-Black tree红黑树是一个**高度平衡的二叉搜索树**，二叉搜索树的特性使得能够快速查找和插入元素，红黑树又能保持高度平衡，不会有一侧的结点过深导致插入和查找的时间复杂度变高。

2. 红黑树提供iterator,能够进行“**遍历**”操作，并且按照正常的++遍历，能够得到有序的元素排列

3. 我们不应该使用红黑树的iterator来改变元素值（因为元素具有严谨的排序规则），但是编程层面下并没有阻止进行这种操作，那是因为红黑树也作为map容器的底层实现，而map容器是允许改变value中的data值的。

4. 红黑树提供两种insertion操作：**insert_unique()和insert_equal()**。前者表示结点的key一定是整个树中独一无二的，后者表示key可以重复插入。

![image-20220611002715291.png](/images/notes/stl-source-analysis/image-20220611002715291.png)

- 举例实现一个红黑树

![image-20220611003025211.png](/images/notes/stl-source-analysis/image-20220611003025211.png)

- GN4.9下的_Rb_tree实现

![image-20220611004134356.png](/images/notes/stl-source-analysis/image-20220611004134356.png)

### 2.9.2set/multiset容器

#### 2.9.2.1基本概念

1. set/multiset以rb_tree为底层结构，因此有**【元素自动排序】**特性，排序的依据是key，而set/multiset的value元素中只有key，没有data，所以**value就是key，key就是value**。

2. set/multiset提供“遍历”操作以及iterators(使用的是rb_tree提供的iterators)。按正常++的规则遍历能够获得排序状态

3. 我们无法使用set/multiset的iterators改变元素值，因为key有严谨的排序规则。set/multiset的iterator是其底部的RB tree的**const-iterator**,其本质是一个常量指针，因此**无法修改指向元素的值**。

4. set容器的元素key必须独一无二，所以它的insert()用的是rb_tree的**insert_unique()**。

5. multiset容器的元素key可以重复，所以它的insert()用的是rb_tree的**insert_equal()**。

#### 2.9.2.2GN.9下set容器的实现

> **identity**<T>**模板类是GNC自带的，标准库中并不含有该实现**

![image-20220611131640299.png](/images/notes/stl-source-analysis/image-20220611131640299.png)

#### 2.9.2.3VC6下set容器的实现

> **VC6并没有实现对应的KeyOfValue的类(例:GNC的identity**<T>**)，所以在set容器内实现一个内部类，告诉编译器如何从Value中获取key值。**

![image-20220611131839077.png](/images/notes/stl-source-analysis/image-20220611131839077.png)

### 2.9.3map/multimap容器

#### 2.9.3.1基本概念

1. map/multimap以rb_tree为底层结构，因此具有【元素自动排序】特性。排序的依据是key。

2. map/multimap提供“遍历”操作及iterators。按正常++遍历能够获得排序状态。

3. 我们无法使用map/multimap的iterator改变元素key（key有其严谨的排列规则），但是它可以用来改变元素data。为了实现这个特性，map/multimap内部将指定的key值设为const，规定key是一个不可修改的数据。

4. map容器的元素key必须独一无二，所以它的insert()用的是rb_tree的**insert_unique()**。

5. multimap容器的元素key可以重复，所以它的insert()用的是rb_tree的**insert_equal()**。

#### 2.9.3.2GNC2.9下map容器的实现

> **select1st**<T>**是GNC自己实现的类，标准库中并未实现**

![image-20220611133416247.png](/images/notes/stl-source-analysis/image-20220611133416247.png)

#### 2.9.3.3VC6下map的实现

VC6下的map容器时**自定义实现一个内部类作为tb_tree的KeyOfValue参数**

![image-20220611133739905.png](/images/notes/stl-source-analysis/image-20220611133739905.png)

#### 2.9.3.4map容器特有的operator[]

![image-20220611135728813.png](/images/notes/stl-source-analysis/image-20220611135728813.png)

### 2.9.4hash_table哈希表

#### 2.9.4.1基本概念

- 放入一个元素时，会先通过特定的哈希函数计算出桶（桶是一个vector容器）中对应的编号，然后往编号对应的位置存放元素。

- 当通过哈希函数计算出的编号对应位置已存放了元素，那就会发生**哈希碰撞**。

- 解决哈希碰撞有多种方法，比如链地址法，再哈希法等，而标准库的hash_table用的方法则是链地址法：桶中的每个位置都存放一条链表指针，当同一编号下已存在元素，则会添加到当前编号的链表末尾，即通过链表来存储同一编号下的元素。

- 要查找元素时，则会先通过哈希函数计算出对应编号，然后再在编号对应链表中顺序查找目标key值。

![image-20220611180151918.png](/images/notes/stl-source-analysis/image-20220611180151918.png)

- **当哈希表中元素个数大于桶(vector容器)的大小时，进行扩容**

![image-20220611183024756.png](/images/notes/stl-source-analysis/image-20220611183024756.png)

#### 2.9.4.2GN2.9hash_table的实现

![image-20220611205729587.png](/images/notes/stl-source-analysis/image-20220611205729587.png)

- **具体的实现类如下**

![image-20220611210349311.png](/images/notes/stl-source-analysis/image-20220611210349311.png)

#### 2.9.4.3哈希函数的实现与作用

- **标准库提供的哈希函数，是利用模板的特化实现多种类型的哈希函数**

- 使用hash function哈希函数的**目的**：希望根据元素值计算出一个hash code哈希值（**一个可进行取模运算的值**，使得hash code能找到对应位置），使得元素经过hash code映射后能**【足够杂乱足够随机的放置于hashtable中】**，越是杂乱随机，越是不容易发生哈希碰撞。

![image-20220611210542635.png](/images/notes/stl-source-analysis/image-20220611210542635.png)

![image-20220611210912808.png](/images/notes/stl-source-analysis/image-20220611210912808.png)

- **modulus取模运算的应用场景**

![image-20220611212127857.png](/images/notes/stl-source-analysis/image-20220611212127857.png)

- **执行哈希函数的实例**

![image-20220611212406694.png](/images/notes/stl-source-analysis/image-20220611212406694.png)

### 2.95unordered(hash)容器

> **C++11之后hash容器的名称由hash改为unordered**

**这些unordered容器底层使用的都是hash_table**

![image-20220611214402054.png](/images/notes/stl-source-analysis/image-20220611214402054.png)


