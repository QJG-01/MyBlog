---
title: STL源码剖析（3/8）vector/array/deque与容器适配器
published: 2026-03-17T23:56:00+08:00
tags:
  - C++
  - STL
  - vector
  - deque
  - 容器适配器
category: STL
---
## 2.5vector容器

### 2.5.1GNC2.9版本下的vector

#### 2.5.1.1vector容器的实现原理

![image-20220610001550275.png](/images/notes/stl-source-analysis/image-20220610001550275.png)



#### 2.5.1.2push_back()函数的实现原理

![image-20220610002017046.png](/images/notes/stl-source-analysis/image-20220610002017046.png)

![image-20220610002459299.png](/images/notes/stl-source-analysis/image-20220610002459299.png)

#### 2.5.1.3vector容器使用的迭代器iterator

![image-20220610003806605.png](/images/notes/stl-source-analysis/image-20220610003806605.png)

### 2.5.2GNC4.9版本下的vector

#### 2.5.2.1vector容器实现

- 由图可见，2.9版本的vector只有一个类。而4.9版本拥有了父子类关系，并且父类中还包含着其它的类，实现的更为复杂。

![image-20220610003938850.png](/images/notes/stl-source-analysis/image-20220610003938850.png)

#### 2.5.2.1vector iterator

![image-20220610005205642.png](/images/notes/stl-source-analysis/image-20220610005205642.png)

## 2.6Array容器

### 2.6.1把普通数组包装成容器的原因

- 包装成容器后的数组具有iterator迭代器，使得数组能够享用标准库中的算法。

### 2.6.2不同版本下的array容器的实现

#### 2.6.2.1TR1版本

![image-20220610011143629.png](/images/notes/stl-source-analysis/image-20220610011143629.png)

#### 2.6.2.1GN4.9版本

![image-20220610011318255.png](/images/notes/stl-source-analysis/image-20220610011318255.png)

## 2.7deque容器

### 2.7.1GN2.9版的deque容器的实现

- 由多个分段连续的缓冲区和一个中控器组成，本身不是连续地址存储的，但能逻辑上实现连续存储，所以使用的是随机访问迭代器。

- ***中控器其实是一个vector容器，当该vector容量不足时，会进行两倍扩容，并会把元素（T）搬移到容器的中间位置，方便deque容器对头尾进行操作。***

![image-20220610162720399.png](/images/notes/stl-source-analysis/image-20220610162720399.png)

![image-20220610163111038.png](/images/notes/stl-source-analysis/image-20220610163111038.png)

### 2.7.2deque容器的iterator迭代器

![image-20220610163654051.png](/images/notes/stl-source-analysis/image-20220610163654051.png)

### 2.7.3通过insert()函数了解deque容器的特性

![image-20220610172416796.png](/images/notes/stl-source-analysis/image-20220610172416796.png)

![image-20220610172313367.png](/images/notes/stl-source-analysis/image-20220610172313367.png)

> **利用deque容器左右两端都可插入元素的特性，在insert元素时选择元素更少的一端进行插入操作，优化插入的时间复杂度。**

### 2.7.4deque容器如何模拟连续空间

> **通过对迭代器的 +，-，++，--，+=，-=等操作符进行重载操作，实现逻辑上的连续存储。**

**模拟连续空间的实现都是deque_iterators的功劳。**

![image-20220610192215046.png](/images/notes/stl-source-analysis/image-20220610192215046.png)

![image-20220610192932461.png](/images/notes/stl-source-analysis/image-20220610192932461.png)

![image-20220610194503421.png](/images/notes/stl-source-analysis/image-20220610194503421.png)

![image-20220610194556811.png](/images/notes/stl-source-analysis/image-20220610194556811.png)

### 2.7.5GN4.9版的deque实现

> **跟其他容器相似，较新版本的容器实现更为的复杂，从原本只使用一个class到现在使用多个class，具有父子类和包含的关系。**

![image-20220610194933727.png](/images/notes/stl-source-analysis/image-20220610194933727.png)

## 2.8容器适配器

### 2.8.1queue队列

> **底层其实是由deque容器实现的，所有操作其实都是在使用deque容器进行操作**

**自身并没有提供iterator迭代器访问元素**

![image-20220610201006856.png](/images/notes/stl-source-analysis/image-20220610201006856.png)

### 2.8.2stack栈

![image-20220610201319651.png](/images/notes/stl-source-analysis/image-20220610201319651.png)

### 2.8.3queue和stack的结构特性

1. **因为没有提供iterator,所以不能够遍历元素**

2. **只要可以执行相应的函数，就可以用不同的容器实现stack和queue**。

3. **因为模板的特性，使用不同容器实现queue和stack时，编译器不会检查全部函数是否可以使用，只有需要使用该函数时才会检查是否能够找到该函数。所以用一些容器实现deque和stack时编译器并不会报错，而会在在使用某个函数时发生错误而报错。**

![image-20220610201450378.png](/images/notes/stl-source-analysis/image-20220610201450378.png)

![image-20220610201842147.png](/images/notes/stl-source-analysis/image-20220610201842147.png)

![image-20220610202013363.png](/images/notes/stl-source-analysis/image-20220610202013363.png)


