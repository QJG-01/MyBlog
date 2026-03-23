---
title: STL源码剖析（7/8）仿函数与适配器
published: 2026-03-17T23:52:00+08:00
tags:
  - C++
  - STL
  - 仿函数
  - 适配器
  - bind
category: STL
---
## 五.仿函数

### 5.1仿函数functors概念

1. **当一个类只重载了一个operator()操作符，由个类生成的对象的使用形式像一个函数，这种对象叫做函数对象，又称做仿函数。**

2. **仿函数一般具有3中类型：算术类，逻辑运算类，相对关系类**

3. **仿函数只作用于算法中，它提供给算法一个可调用的函数，算法根据仿函数的实现呈现出不同的形式。**

![image-20220613125748348.png](/images/notes/stl-source-analysis/image-20220613125748348.png)

### 5.2GNU C++独有的仿函数

![image-20220613125902431.png](/images/notes/stl-source-analysis/image-20220613125902431.png)

### 5.2.3仿函数functors的可适配(adaptable)条件

> **当仿函数继承了对应的父类，则该仿函树为可适配的。否则无法适配，不能被适配器调用。**

![image-20220613131213229.png](/images/notes/stl-source-analysis/image-20220613131213229.png)

- **举例如下**

![image-20220613131532016.png](/images/notes/stl-source-analysis/image-20220613131532016.png)

## 六.适配器

### 6.1适配器的基本概念

1. 适配器，又可以叫改造器，用于对一个容器，迭代器或者仿函数进行改造，形成一个新的容器，迭代器和仿函数。

2. 适配器有三种类型：容器适配器，迭代器适配器，函数适配器。

3. 容器适配器：基于标准容器实现的容器，比如stack，queue是基于deque容器实现的，priority_queue是基于vector容器实现的。

4. 迭代器适配器：对一种迭代器进行相应修改形成一个新的迭代器，比如将一个迭代器反转后形成的reverse_iterator。

5. 函数适配器：对一个函数或是函数对象的参数个数，参数值，函数名进行改造后形成的新的仿函数。

> **通常，一个类想要使用另一个类的成员时，可以使用继承或者包含的方式。**

**适配器也要使用被适配目标的数据内容，而适配器通常采用的都是包含的方式，即在内部包含一个目标类。**

**一个适配器的实现过程，其实就是先把要适配的东西记录下来，然后再按照要求改造这个东西。**

![image-20220613144020342.png](/images/notes/stl-source-analysis/image-20220613144020342.png)

### 6.2容器适配器

![image-20220613144854619.png](/images/notes/stl-source-analysis/image-20220613144854619.png)

### 6.3函数适配器

#### 6.3.1 binder2nd

> **作用：将目标仿函数的第二个参数绑定为某一个实参。**

    1. **调用辅助函数bind2nd,帮助我们调用函数适配器binder2nd的构造函数**

    2. **利用函数适配器的构造函数记录下目标仿函数和实参数值。**

    3. **函数适配器也是一个函数，会实现operator()操作符,里面调用的其实就是目标仿函数，然后将记录下来的实参值传递到第二个参数上去调用，达到绑定的效果。**

    4. **所以，往算法中传递的实际上是一个函数适配器的临时对象，算法调用该临时对象时，就是在调用函数适配器里面重载的operator()操作符。**

**实现原理：**

![image-20220613151729753.png](/images/notes/stl-source-analysis/image-20220613151729753.png)

#### 6.3.2 not1

> **作用：将适配的函数的结果取反**

![image-20220613152809970.png](/images/notes/stl-source-analysis/image-20220613152809970.png)

#### 6.3.3新型的适配器 bind

![image-20220613162222755.png](/images/notes/stl-source-analysis/image-20220613162222755.png)

1.`auto fn_five = bind (my_divide,10,2);`

将my_divide函数的第一个参数绑定为10，第二个参数绑定为2。然后赋值给函数 fn_five()。

实际调用： `return 10/2`

2.`auto fn_half = bind (my_divide,_1,2);`

将my_divide函数的第一个参数绑定到占位符1号，第二个参数绑定为2。然后赋值给函数 fn_half( x )。

实际调用：`return x/2`

> **fn_half函数的参数传递形式：第一个参数传递给 _1,第二个传递给 _2，第三个....。**

3.`auto fn_invert = bind (my_divide,_2,_1);`

将my_divide函数第一个参数绑定到_2,第二个参数绑定到 _1。然后赋值给函数 fn_invert( x, y)。

实际调用：`return y/x`

4.`auto fn_rounding = bind<int> (my_divide,_1,_2);`

定义bind的模板类为int类型，表明将my_divide函数返回类型设为int,然后第一个参数绑定到_1,第二个参数绑定到 _2。然后赋值给 fn_rounding( x, y)。

实际调用：`return  int(x/y)`

5.`auto bound_memfn = bind(&MyPair::multiply, _1);`

将MYPair成员函数multiply的第一个参数( this )绑定到_1。赋值给函数 bound_memfn( x );

实际调用：`return x.multiply()`

> **成员函数的参数列表中有个隐藏的参数 this，表示调用该成员函数的对象。**

6.`auto bounde_memdata = bind(&MyPair::a,ten_two);`

将对象ten_two的成员变量a绑定到bounde_memdata()。

实际调用：`ten_two.a`

7.`auto bound_memdata2 = bind(&MyPair::b,_1);`

将MyPair对象 _1 的成员变量b绑定到bound_memdata2( x ),第一个参数x传递给 _1。

实际调用：`x.b`

### 6.4迭代器适配器

#### 6.4.1reverse_iterator反转迭代器

> **作用：将目标迭代器适配成一个逆向的版本**

![image-20220613185050108.png](/images/notes/stl-source-analysis/image-20220613185050108.png)

#### 6.4.2 insert_iterator插入迭代器

> **作用：往指定的容器的指定位置插入元素，通常用于防止复制一片区间元素到另一片区间时发生的覆盖问题，防止复制到未分配的内存中。**

**一般搭配copy进行使用。**

![image-20220613191515169.png](/images/notes/stl-source-analysis/image-20220613191515169.png)

### 6.5 X适配器(未知种类的适配器)

#### 6.5.1ostream_iterator

> **将一个迭代器适配成一个输出流，一般搭配copy一起使用。**

**作用：它是一个I/O流适配器，能够获得一个元素保存在缓冲区中，供ostream输出。**

![image-20220613193720584.png](/images/notes/stl-source-analysis/image-20220613193720584.png)

#### 6.5.2istream_iterator

> **istream_iterator就是将一个迭代器适配成输入流,因此又叫输入流迭代器。**

**作用：类似于普通的输入流，它从指定的输入流中读取元素，并且记录起来。**

![image-20220613200718046.png](/images/notes/stl-source-analysis/image-20220613200718046.png)

![image-20220613201027035.png](/images/notes/stl-source-analysis/image-20220613201027035.png)


