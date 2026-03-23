---
title: STL源码剖析（6/8）算法与迭代器分类/Traits
published: 2026-03-17T23:53:00+08:00
tags:
  - C++
  - STL
  - 算法
  - iterator_traits
  - type_traits
category: STL
---
## 四.算法

### 4.1什么是算法

1. 从语言层面上看：容器，迭代器，仿函数，适配器，分配器都是一个class template模板类，而算法Algorithm是一个function template模板函数。

2. Algorithms算法看不见Containers容器，对其一无所知，它都是通过iterator作为中间层来访问容器；所以，它所需要的的一切信息都要从iterator中取得，而iterator迭代器必须能够Algorithm的所有提问，才能搭配该Algorithm的所有操作，因此iterator有必须要遵循的原则。

![image-20220612161103198.png](/images/notes/stl-source-analysis/image-20220612161103198.png)

![image-20220612161322856.png](/images/notes/stl-source-analysis/image-20220612161322856.png)

### 4.2各种容器的iterators的iterator_category（迭代器种类）

#### 4.2.1五种iterator category

![image-20220612161710419.png](/images/notes/stl-source-analysis/image-20220612161710419.png)

#### 4.2.2各版本下迭代器的iterator_category定义方式

![image-20220612162146989.png](/images/notes/stl-source-analysis/image-20220612162146989.png)

![image-20220612162324249.png](/images/notes/stl-source-analysis/image-20220612162324249.png)

### 4.3iterator_category对算法的影响

> 如下图所示，算法向迭代器提问iterator_category的类型，迭代器回答，然后算法会针对iterator_category的不同类型来执行不同的函数，而这些函数往往都能发挥出这种类别迭代器的优势，提高算法的效率。

- **例1**

![image-20220612163115729.png](/images/notes/stl-source-analysis/image-20220612163115729.png)

- **例2**

![image-20220612164430849.png](/images/notes/stl-source-analysis/image-20220612164430849.png)

### 4.4iterator_category 和 type_traits对算法的影响

![image-20220612165943910.png](/images/notes/stl-source-analysis/image-20220612165943910.png)

### 4.5iterator_traits 和 type_traits对算法的影响

- **例1：执行destroy()函数时：**

![image-20220612170229214.png](/images/notes/stl-source-analysis/image-20220612170229214.png)

![image-20220612172053621.png](/images/notes/stl-source-analysis/image-20220612172053621.png)

- **例2：当某种iterator种类无法执行某些操作时，可以利用iterator_traits 和 type_traits为该种类提供一个专属的版本**

![image-20220612173736805.png](/images/notes/stl-source-analysis/image-20220612173736805.png)

### 4.6算法的源码中对iterator_category的“暗示”

> **各种算法的实现并没有强制规定只能传某个种类的迭代器，而是以模板函数的形式接受参数，并且模板类名=算法希望你用的迭代器种类名**

**当该迭代器无法支持算法的操作时，编译器才会报错。**

![image-20220612201418600.png](/images/notes/stl-source-analysis/image-20220612201418600.png)

### 4.7各个常用算法的源代码剖析

#### 4.7.1C和C++算法呈现的形式

![image-20220612210815562.png](/images/notes/stl-source-analysis/image-20220612210815562.png)

> 算法的参数形式一般具有两种：

​	1.迭代器+....

​	2.迭代器+...+可使用函数调用操作符的参数(函数，函数对象)

#### 4.7.2accumulate算法

![image-20220612212322596.png](/images/notes/stl-source-analysis/image-20220612212322596.png)

#### 4.7.3for_each算法

![image-20220612221345503.png](/images/notes/stl-source-analysis/image-20220612221345503.png)

#### 4.7.4replace，replace_if,replace_copy算法

![image-20220612230837864.png](/images/notes/stl-source-analysis/image-20220612230837864.png)

#### 4.7.5count，count_if算法

![image-20220612231851337.png](/images/notes/stl-source-analysis/image-20220612231851337.png)

#### 4.7.6find,find_if算法

![image-20220612232142439.png](/images/notes/stl-source-analysis/image-20220612232142439.png)

#### 4.7.7sort算法

![image-20220612232544375.png](/images/notes/stl-source-analysis/image-20220612232544375.png)

#### 4.7.8binary_search算法

![image-20220612233323691.png](/images/notes/stl-source-analysis/image-20220612233323691.png)


