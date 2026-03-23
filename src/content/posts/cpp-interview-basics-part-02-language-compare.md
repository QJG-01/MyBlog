---
title: 计算机基础面试题（2/7）C++语言对比与C++11
published: 2026-03-23T23:56:00+08:00
tags:
  - C++
  - 面试题
  - C++11
  - 语言特性
  - C和C++
category: C++面试
---
## 2.语言对比

### 2.1 C++ 11 新特性

**1. auto 类型推导**
auto 关键字：自动类型推导，编译器会在 **编译期间** 通过初始值推导出变量的类型，通过 auto 定义的变量必须有初始值。

**2. decltype 类型推导**
decltype 关键字：decltype 是“declare type”的缩写，译为“声明类型”。和 auto 的功能一样，都用来在编译时期进行自动类型推导。如果希望从表达式中推断出要定义的变量的类型，但是不想用该表达式的值初始化变量，这时就不能再用 auto。decltype 作用是选择并返回操作数的数据类型。

auto 与decltype区别：

```c++
auto var = val1 + val2; 
decltype(val1 + val2) var1 = 0; 
```

- auto 根据 **=** 右边的初始值 val1 + val2 推导出变量的类型，并将该初始值赋值给变量 var；decltype 根据 val1 + val2 表达式推导出变量的类型，变量的初始值和与表达式的值无关。
- auto 要求变量必须初始化，因为它是根据初始化的值推导出变量的类型，而 decltype 不要求，定义变量的时候可初始化也可以不初始化。

**3. lambda 表达式**
lambda 表达式，又被称为 lambda 函数或者 lambda 匿名函数。

lambda匿名函数的定义:

```
[捕获列表] (形参列表) mutable 异常列表-> 返回类型
{
    函数体
}
```

- 各项的含义：
  - 捕获列表：捕获外部变量，捕获的变量可以在函数体中使用
    - []：默认不捕获任何变量；
    - [=]：默认以值捕获所有变量；
    - [&]：默认以引用捕获所有变量；
    - [x]：仅以值捕获x，其它变量不捕获；
    - [&x]：仅以引用捕获x，其它变量不捕获；
    - [=, &x]：默认以值捕获所有变量，但是x是例外，通过引用捕获；
    - [&, x]：默认以引用捕获所有变量，但是x是例外，通过值捕获；
    - [this]：通过引用捕获当前对象（其实是复制指针）；
    - [*this]：通过传值方式捕获当前对象；
  - **形参列表**：和普通函数的形参列表一样（可省略，即无参数列表）
  - **mutable**：mutable 关键字，如果有，则表示在函数体中可以修改捕获变量
  - **异常列表**：noexcept / throw(…),和普通函数的异常列表一样，可省略，即代表可能抛出任何类型的异常。
  - **返回类型**：和函数的返回类型一样。可省略，如省略，编译器将自动推导返回类型。
  - **函数体**：代码实现。可省略，但是没意义。

**使用示例：**

```c++
void LambdaDemo()
{
    int a = 1;
    int b = 2;
    auto lambda = [a, b](int x, int y)mutable throw() -> bool
    {
        return a + b > x + y;
    };
    bool ret = lambda(3, 4);
}
```

**lambda编译器实现原理**

编译器实现 **lambda 表达式**大致分为一下几个步骤：

1. 创建 **lambda匿名类**，实现构造函数，使用 lambda 表达式的函数体重载 **operator()**（所以 lambda 表达式 也叫匿名函数对象）
2. 创建 lambda 对象
3. 通过对象调用 **operator()**

编译器将 lambda 表达式翻译后的代码：

```c++
class lambda_xxxx
{
private:
    int a;
    int b;
public:
    lambda_xxxx(int _a, int _b) :a(_a), b(_b)
    {
    }
    bool operator()(int x, int y) throw()
    {
        return a + b > x + y;
    }
};
void LambdaDemo()
{
    int a = 1;
    int b = 2;
    lambda_xxxx lambda = lambda_xxxx(a, b);
    bool ret = lambda.operator()(3, 4);
}
```

其中，类名 **lambda_xxxx** 的 xxxx 是为了防止命名冲突加上的。

1. lambda 表达式中的**捕获列表**，对应 lambda_xxxx 类的 **private 成员**
2. lambda 表达式中的**形参列表**，对应 lambda_xxxx 类成员函数 **operator() 的形参列表**
3. lambda 表达式中的 **mutable**，表明 lambda_xxxx 类成员函数 **operator() 的是否具有常属性 const，即是否是 常成员函数**
4. lambda 表达式中的**返回类型**，对应 lambda_xxxx 类成员函数 **operator() 的返回类型**
5. lambda 表达式中的**函数体**，对应 lambda_xxxx 类成员函数 **operator() 的函数体**

另外，lambda 表达 捕获列表的捕获方式，也影响 对应 lambda_xxxx 类的 private 成员 的类型

1. 值捕获：private 成员的类型与捕获变量的类型一致
2. 引用捕获：private 成员 的类型是捕获变量的引用类型

**4. 范围 for 语句**

```c++
for (declaration : expression){
    statement
}
```

参数的含义：

- expression：必须是一个序列，例如用花括号括起来的初始值列表、数组、vector ，string等，这些类型的共同特点是拥有能返回迭代器的 beign、end 成员。
- declaration：此处定义一个变量，序列中的每一个元素都能转化成该变量的类型，常用 auto 类型说明符。

**5. 右值引用**
右值引用：绑定到右值的引用，用 **&&** 来获得右值引用，右值引用只能绑定到要销毁的对象。为了和右值引用区分开，常规的引用称为左值引用。

```c++
#include <iostream>
#include <vector>
using namespace std;
int main()
{
    int var = 42;
    int &l_var = var;
    int &&r_var = var; // error: cannot bind rvalue reference of type 'int&&' to lvalue of type 'int' 错误：不能将右值引用绑定到左值上

    int &&r_var2 = var + 40; // 正确：将 r_var2 绑定到求和结果上
    return 0;
}
```

**6. 标准库 move() 函数**
move() 函数：通过该函数可获得绑定到左值上的右值引用，该函数包括在 utility 头文件中。该知识点会在后续的章节中做详细的说明。

**7. 智能指针**
相关知识已在第一章中进行了详细的说明，这里不再重复。

**8. delete 函数和 default 函数**

- delete 函数：= delete 表示该函数不能被调用。
- default 函数：= default 表示编译器生成默认的函数，例如：生成默认的构造函数。

```c++
#include <iostream>
using namespace std;

class A
{
public:
	A() = default; // 表示使用默认的构造函数
	~A() = default;	// 表示使用默认的析构函数
	A(const A &) = delete; // 表示类的对象禁止拷贝构造
	A &operator=(const A &) = delete; // 表示类的对象禁止拷贝赋值
};
int main()
{
	A ex1;
	A ex2 = ex1; // error: use of deleted function 'A::A(const A&)'
	A ex3;
	ex3 = ex1; // error: use of deleted function 'A& A::operator=(const A&)'
	return 0;
}
```

### 2.2 C 和 C++ 的区别

首先说一下面向对象和面向过程：

- 面向过程的思路：分析解决问题所需的步骤，用函数把这些步骤依次实现。
- 面向对象的思路：把构成问题的事务分解为各个对象，建立对象的目的，不是完成一个步骤，而是描述某个事务在解决整个问题步骤中的行为。
- 区别和联系：
  - 语言自身：C 语言是面向过程的编程，它最重要的特点是函数，通过 main
    函数来调用各个子函数。程序运行的顺序都是程序员事先决定好的。C++ 是面向对象的编程，类是它的主要特点，在程序执行过程中，先由主 main 函数进入，定义一些类，根据需要执行类的成员函数，过程的概念被淡化了（实际上过程还是有的，就是主函数的那些语句。），以类驱动程序运行，类就是对象，所以我们称之为面向对象程序设计。面向对象在分析和解决问题的时候，将涉及到的数据和数据的操作封装在类中，通过类可以创建对象，以事件或消息来驱动对象执行处理。
  - 应用领域：C 语言主要用于嵌入式领域，驱动开发等与硬件直接打交道的领域，C++ 可以用于应用层开发，用户界面开发等与操作系统打交道的领域。
  - C++ 既继承了 C 强大的底层操作特性，又被赋予了面向对象机制。它特性繁多，面向对象语言的多继承，对值传递与引用传递的区分以及 const 关键字，等等。
  - C++ 对 C 的“增强”，表现在以下几个方面：类型检查更为严格。增加了面向对象的机制、泛型编程的机制（Template）、异常处理、运算符重载、标准模板库（STL）、命名空间（避免全局命名冲突）。



