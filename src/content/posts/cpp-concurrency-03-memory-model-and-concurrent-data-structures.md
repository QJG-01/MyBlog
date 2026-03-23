---
title: C++多线程与并发（3/5）内存模型与并发数据结构
published: 2026-03-16T22:54:00+08:00
tags:
  - C++
  - 内存模型
  - 原子操作
  - 并发数据结构
  - 无锁编程
category: C++并发
---

## 5 内存模型和原子操作

### **5.1 内存模型**
#### **5.1.1 对象与内存位置**
1. **对象的本质**
   
   - C++程序中的所有数据均由**对象**构成（包括基本类型、用户自定义类实例、数组等）。
   - 对象是“存储区域”，可包含子对象（如类成员、数组元素），但基本类型（如`int`）无子对象。
   
2. **内存位置规则**
   
   - 无论是怎么样的类型，都会存储在**一个或多个内存位置**上。
   
   - 内存位置定义：
     - 每个内存位置不是标量类型的对象，就是标量类型的子对象。
     - **相邻位域共享同一内存位置**（如图中`bf1`和`bf2`）。
     - **宽度为0的位域**（如`bf3`）强制后续位域（`bf4`）对齐到新内存位置。
     
     - 非标量类型由多个内部内存位置组成。

> 图示占位：image-20250730174149623（原始本地图片未找到）

#### **5.1.2 并发访问的核心规则**
1. **安全访问原则**
   - **不同内存位置**：多线程同时访问无冲突（无需同步）。
   - **同一内存位置**：
     - 若所有线程**只读**：安全。
     - 若任一线程**写入**：需通过**同步机制**避免数据竞争。

2. **数据竞争的后果**
   - 未同步的并发写操作 → **未定义行为）**。
   - 危害性：未定义行为可能导致程序崩溃、数据损坏等严重后果。

3. **同步方案**
   - **互斥锁**：强制线程顺序访问。
   - **原子操作**：避免未定义行为，但**并没有强制规定线程间的访问顺序**（仅确保操作在定义行为区域内）。

#### **5.1.3 修改顺序**
1. **修改顺序的核心定义**
   - 每个对象在程序初始化后即确定**唯一的、全局的修改顺序**，这个顺序涵盖了程序**所有线程**对该对象进行的所有写操作（修改）
     - 所有线程看到的对象 `X` 的被修改顺序（`X1 -> X2 -> X3`）都是一样的。
   - 线程实际**执行顺序**可能不同，但必须遵守对象的**修改顺序**：
     - **线程视角：** 一个线程看到对象 `X` 被修改的顺序（`X1 -> X2 -> X3`）和看到对象 `Y` 被修改的顺序（`Y1 -> Y2 -> Y3`），这两个顺序在不同线程眼里**可能完全不同**。
     - 线程A可能看到的执行顺序为 `X1, Y1, X2, Y2, X3, Y3`
     - 线程B可能看到的执行顺序为 `Y1, Y2, X1, X2, Y3, X3`
     - **只要每个线程对于 `X` 的修改顺序感知是 `X1->X2->X3`，对于 `Y` 的修改顺序感知是 `Y1->Y2->Y3`，且 `X` 和 `Y` 各自的修改顺序全局一致，那么就是符合规则的。** 
     - 这个规则的定义允许编译器和硬件对涉及不同内存位置的操作**进行大量的优化**（重排序）。这也是为什么需要同步原语（锁、原子操作的内存序）来建立不同对象操作之间的 `happens-before`关系
2. **投机执行的限制**
   - 处理器或编译器有时会进行**投机执行**（Speculative Execution），即提前执行一些可能不需要执行的指令。
   - 内存模型规定，这种投机执行**不能违反**对象的修改顺序。
   - **具体限制：**
     - 如果一个读操作发生在修改顺序中的某个写操作**之后**（在修改顺序的逻辑时间线上），那么该读操作必须返回该写操作写入的值，或者返回发生在该写操作**之后**的另一个写操作的值（即不能返回旧值）。
     - 如果一个写操作发生在修改顺序中的某个写操作**之后**，那么它必须实际发生在那个写操作之后（在修改顺序中占据后面的位置）。
3. **非原子对象的同步要求**
   - 如果对象是**非原子类型**（普通的 `int`, `struct` 等），编译器/硬件/运行时系统**不保证**线程能自动、正确地观察到全局修改顺序。
   - 这时，程序员**必须**通过**显式的同步操作**（如互斥锁 `std::mutex`、条件变量 `std::condition_variable` 或内存屏障 `std::atomic_thread_fence`）来强制线程在访问该对象时遵守修改顺序。
   - 如果两个或多个线程在没有足够同步的情况下访问同一个非原子对象，并且至少有一个访问是写操作，就会发生数据竞争。数据竞争是**未定义行为（Undefined Behavior）**，程序行为完全不可预测，可能崩溃、产生错误结果或出现诡异现象。


4. **原子操作的保证**
   - 如果对象声明为**原子类型**（`std::atomic<T>`），编译器（和底层硬件）**负责自动处理必要的同步**。
   - 原子操作确保对该对象的访问（读、写、读-修改-写）都是原子的（不可分割的），并且具有特定的**内存顺序**语义（如 `memory_order_relaxed`, `memory_order_acquire`, `memory_order_release`, `memory_order_seq_cst`）。
   - 这些内存顺序语义定义了原子操作如何影响修改顺序的可见性以及与其他操作的排序关系，从而保证所有线程都能正确感知到该原子对象的修改顺序。

------

### 5.2 原子操作和原子类型

- **原子操作**：不可分割的操作，系统线程无法观察到操作完成一半的状态
- **非原子操作风险**：可能被其他线程观察到中间状态，导致数据竞争和未定义行为
- **原子类型作用**：提供线程安全的操作，避免显式锁的使用

#### **5.2.1 标准原子类型**
1. **头文件与实现**
   - 定义在`<atomic>`头文件中
   - 基本都有一个接口`is_lock_free()`：判断实现是否基于原子指令（true）还是内部锁（false）
   - C++17新增静态成员变量`static constexpr bool is_always_lock_free`：编译时判断无锁属性

2. **无锁宏定义**
   - 标准库提供`ATOMIC_*_LOCK_FREE`系列宏，在编译时对各种整型原子操作是否无锁进行判别。（如`ATOMIC_INT_LOCK_FREE`）
   - 取值含义：
     - 0：非无锁
     - 1：运行时确定
     - 2：总是无锁

3. **原子类型分类**
   - `std::atomic_flag`：唯一保证无锁的布尔标志，只有它不提供 `is_lock_free()`
   - 特化类型（`std::atomic<T>`）：支持数值类型/指针/自定义类型
   - 备选类型名：标准原子类型的备选名和与其相关的`std::atomic<>`特化相关联，如`atomic_bool`对应`std::atomic<bool>`
   - 固定宽度类型：标准原子类型定义(`typedef`)和对应的内置类型定义(`typedef`)相关联，如`atomic_int_least8_t`对应`int_least8_t`

4. **操作限制**
   - 不可拷贝构造/赋值（破坏原子性）
   - 支持隐式转换和赋值（返回非原子值）
   - 支持复合赋值运算符（+=, -=等）和递增/递减（++, --）

#### **5.2.2 `std::atomic_flag`**
1. **特性**
   
   - 最简单原子类型，保证无锁
   - 在两个状态间切换：设置(true)和清除(false)
   - 必须用`ATOMIC_FLAG_INIT`初始化，初始化标志位是“清除”状态
   
2. **操作接口**
   - `clear()`：清除标志（存储操作）
   - `test_and_set()`：设置标志并返回旧值（读-改-写操作）
   - 支持指定内存序参数

3. **应用场景**
   - 实现自旋锁：
     ```c++
     class spinlock_mutex {
         std::atomic_flag flag = ATOMIC_FLAG_INIT;
         void lock() { while(flag.test_and_set(std::memory_order_acquire)); }
         void unlock() { flag.clear(std::memory_order_release); }
     };
     ```

#### **5.2.3 `std::atomic<bool>`**

`std::atomic<bool>`和`std::atomic_flag`的不同之处在于，`std::atomic<bool>`可能不是无锁的。为了保证操作的原子性，其实现中可能需要内置的互斥量。

特殊情况时，可以使用`is_lock_free()`成员函数，检查`std::atomic<bool>`上的操作是否无锁。这是除了`std::atomic_flag`之外，另一个所有原子类型都拥有的特征(`is_lock_free`)。

1. **特性**

   - 支持使用非原子`bool`构造和赋值
   - 拥有完整操作集：`load()`, `store()`, `exchange()`, `compare_exchange`

2. **比较/交换操作**

   - “比较/交换”操作是原子类型编程的基石，它比较原子变量的当前值和期望值，当两值相等时，存储所提供值。当两值不等，期望值就会被更新为原子变量中的值。它的形式表现为`compare_exchange_weak()`和`compare_exchange_strong()`

   - `compare_exchange_weak()`：可能伪失败（需配合循环）

     > 对于`compare_exchange_weak()`，当原始值与预期值一致时，存储也可能会不成功。这最可能发生在缺少单条`CAS`操作(“比较-交换”指令)的机器上，当处理器不能保证这个操作能够原子的完成——可能因为线程的操作执行到必要操作的中间时被切换，并且另一个线程将会被操作系统调度(这里线程数多于处理器数量)，称为“伪失败”(*spurious failure*)

     ```c++
     bool expected = false;
     while(!b.compare_exchange_weak(expected, true) && !expected);
     ```

   - `compare_exchange_strong()`：无伪失败保证

   - 支持为成功/失败分别指定内存序


#### **5.2.4 `std::atomic<T*>`**
1. **指针运算支持**
   
   - `fetch_add()`/`fetch_sub()`：在存储地址上做原子加法和减法
   - 支持复合赋值：`+=`, `-=`, `++`, `--`
   - 接口返回普通指针而非原子引用
   
2. **操作示例**
   ```c++
   std::atomic<Foo*> p(some_array);
   Foo* x = p.fetch_add(2);  // p指向第3个元素，返回首地址
   x = (p -= 1);  // p指向第2个元素，返回当前地址
   ```

#### **5.2.5 标准原子整型的相关操作**
- **支持完整算术运算**：
  - `fetch_add()`, `fetch_sub()`
  - `fetch_and()`, `fetch_or()`, `fetch_xor()`
- **支持复合赋值运算符**：`+=`, `-=`, `&=`, `|=`, `^=`
- **不支持**：乘除/移位操作（需用`compare_exchange`实现）

#### **5.2.6 `std::atomic<T>`类模板**
1. **自定义类型要求**
   - 必须有平凡拷贝赋值运算符（编译器生成）
   - 无虚函数/虚基类
   - 所有成员支持拷贝赋值
   - 比较操作为位比较（memcmp语义）

2. **使用限制**
   - 仅支持基础操作：`load()`, `store()`, `exchange()`, `compare_exchange`
   - 复杂类型（如vector）不可用（推荐mutex）
   - 浮点类型可能因精度问题导致意外失败

3. **无锁条件**
   - `T`类型大小≤`int`或`void*`时可能无锁
   - 支持双字节`CAS(DWCAS)`指令的平台可处理更大类型

#### **5.2.7 原子操作的非成员函数**
1. **设计目的**
   
   - 与C语言兼容，C语言中没有引用。例如，`compare_exchange_weak()`和`compare_exchange_strong()`成员函数的第一个参数（期望值）是一个引用，而`std::atomic_compare_exchange_weak()`（第一个参数是指向对象的指针）的第二个参数是一个指针。
   - 命名规则：
     - 基础版：`std::atomic_XX(&a,...)`
     - 显式指定内存序：`std::atomic_XX_explicit(&a,...)`
   
2. **特例支持**
   
   - `std::atomic_flag`：非成员函数定义为`atomic_flag_test_and_set()`和`std::atomic_flag_clear()`
   - `std::shared_ptr`：提供特殊原子操作（打破了“只有原子类型，才能提供原子操作”的原则）
     
     ```c++
     std::shared_ptr<my_data> p;
     std::shared_ptr<my_data> local = std::atomic_load(&p);
     ```
   
3. **并行技术规范扩展**
   
   - 原子类型`std::experimental::atomic_shared_ptr`：保证对该智能指针类型的操作都是原子的，支持无锁实现，可以作为独立类型提供，并不会给普通的`std::shared_ptr`实例增加开销

------

### 5.3 同步操作和强制排序

在 C++11 及以后的内存模型中，`std::atomic<T>` 提供了不仅仅是“原子性”——还提供了“同步语义”（synchronization）和“强制排序”（ordering）能力，让我们能够用更细粒度、更高性能的方式来组织多线程间的可见性和先行关系。

- **典型场景**：生产者-消费者模型
  - 生产者线程准备数据
  - 消费者线程等待数据就绪标志
  - 需要确保数据写入在标志设置前完成
- **关键挑战**：非原子操作（如`data.push_back()`）与原子操作（如`data_ready=true`）的顺序控制

#### **5.3.1 同步发生（Synchronizes-With）**
- **定义**：原子操作间的跨线程顺序保证机制
- **核心规则**：
  - 原子写操作（W）与后续原子读操作（R）构成同步关系
  - R读取的是W写入的值或更新的值
  - 同步关系通过特定内存序建立
- **实现基础**：
  - 释放操作（release）：`memory_order_release`/`memory_order_acq_rel`/`memory_order_seq_cst`
  - 获取操作（acquire）：`memory_order_acquire`/`memory_order_acq_rel`/`memory_order_seq_cst`
- **示例**：`data_ready=true`（释放）与`data_ready.load()`（获取）建立同步

  ```cpp
  std::vector<int> data;
  std::atomic<bool> data_ready(false);
  
  void reader_thread()
  {
    while(!data_ready.load())  // 1
    {
      std::this_thread::sleep(std::milliseconds(1));
    }
    std::cout<<"The answer="<<data[0]<<"\m";  // 2
  }
  void writer_thread()
  {
    data.push_back(42);  // 3
    data_ready=true;  // 4
  }
  ```

#### **5.3.2 先行发生（Happens-Before）**
- **两大维度**：
  
  1. **单线程顺序**：代码顺序决定的自然执行顺序
  2. **线程间顺序**：通过同步操作建立的跨线程顺序
  
- **线程间先行关键规则**：
  ```mermaid
  graph LR
    A[线程A操作X] -->|同步于| B[线程B操作Y]
    B -->|线程间先行于| C[线程B操作Z]
    A -->|线程间先行于| C
  ```
  
- **传递性**：若A先行于B，B先行于C，则A先行于C

#### **5.3.3 原子操作内存序**

**1. 顺序一致性（Sequentially Consistent, `memory_order_seq_cst`）**

- **特性**：全局唯一执行序列，所有线程观察到的操作顺序一致
- **代价**：多核处理器需全局同步，性能开销最大
- **示例**：
  - 两个写入线程（`write_x`/`write_y`）
  - 两个读取线程（`read_x_then_y`/`read_y_then_x`）
  - 断言`z != 0`恒成立，因为至少一个存储操作被观察到


```cpp
std::atomic<bool> x,y;
std::atomic<int> z;

void write_x()
{
  x.store(true,std::memory_order_seq_cst);  // 1
}

void write_y()
{
  y.store(true,std::memory_order_seq_cst);  // 2
}
void read_x_then_y()
{
  while(!x.load(std::memory_order_seq_cst));
  if(y.load(std::memory_order_seq_cst))  // 3
    ++z;
}
void read_y_then_x()
{
  while(!y.load(std::memory_order_seq_cst));
  if(x.load(std::memory_order_seq_cst))  // 4
    ++z;
}
int main()
{
  x=false;
  y=false;
  z=0;
  std::thread a(write_x);
  std::thread b(write_y);
  std::thread c(read_x_then_y);
  std::thread d(read_y_then_x);
  a.join();
  b.join();
  c.join();
  d.join();
  assert(z.load()!=0);  // 5
}
```

**2. 获取-释放序（Acquire-Release Ordering）**

- **关键内存序**：
  
  | 内存序                      | 操作类型 | 作用                             |
  | --------------------------- | -------- | -------------------------------- |
  | `memory_order_acquire`      | 加载     | 防止后续操作重排到该操作前       |
  | `memory_order_release`      | 存储     | 防止前面操作重排到该操作后       |
  | `memory_order_acq_rel`      | 读改写   | 同时具备获取和释放语义           |
  | `std::memroy_order_consume` | 加载     | 基于**数据依赖**的来规定操作顺序 |
  
- **获取-释放不意味着统一操作顺序**：
  
  ```c++
  // 写入端
  void write_x() { x.store(true, std::memory_order_release); }
  void write_y() { y.store(true, std::memory_order_release); }
  
  void read_x_then_y() {
    while(!x.load(std::memory_order_acquire));
    if(y.load(std::memory_order_acquire))  // 1
      ++z;
  }
  void read_y_then_x() {
    while(!y.load(std::memory_order_acquire));
    if(x.load(std::memory_order_acquire))  // 2
      ++z;
  }
  
  int main()
  {
    x=false;
    y=false;
    z=0;
    std::thread a(write_x);
    std::thread b(write_y);
    std::thread c(read_x_then_y);
    std::thread d(read_y_then_x);
    a.join();
    b.join();
    c.join();
    d.join();
    assert(z.load()!=0); // 3
  }
  ```
  - 例子中断言③可能会触发(就如同自由排序那样)，因为在加载x②和y①时，可能读取到false。因为x和y是由不同线程写入，线程c可能看到的是先看到x写入再看到y写入，而线程d可能相反，即不同线程的执行顺序可以不同。
  - 对于读取的结果，两个(读取)线程看到的是两个完全不同的世界。这是因为这里没有对先行顺序进行强制规定导致的。
  
- **获取-释放操作的改进**：将两次存储由一个线程来完成
  
  ```c++
  void write_x_then_y() {
    x.store(true, std::memory_order_relaxed);
    y.store(true, std::memory_order_release);  // 两个操作是由同一个线程串行完成，x的写入先行于y的写入
  }
  
  void read_y_then_x() {
    while(!y.load(std::memory_order_acquire));  // 与y.store同步，
    if(x.load(std::memory_order_relaxed)) ++z;  // 根据传递性，x写入先行于y的读取，因此必然为true
  }
  ```
  - 通过y的释放-获取线程间的同步，保证x写入对读取端可见
  
- **传递同步**：
  
  ```c++
  // 线程1：释放操作
  sync1.store(true, std::memory_order_release);
  
  // 线程2：获取-释放桥接
  while(!sync1.load(std::memory_order_acquire));
  sync2.store(true, std::memory_order_release);
  
  // 线程3：获取操作
  while(!sync2.load(std::memory_order_acquire));
  assert(data[0] == 42);  // 保证可见
  ```
  - 通过中间线程传递同步关系
  
- `std::memory_order_consume` 的语义

  - `consume` 只对**数据依赖**的后续操作施加同步约束，不会约束同一对象上“非依赖”操作的可见性。
  - `memory_order_consume` 是一种比 `memory_order_acquire` 更弱的“获取”语义，专门依赖于编译器／硬件对数据依赖进行的自动屏障优化（但支持度很差，因而在 C++17 后几乎不用，通常直接用 `memory_order_acquire` 替代）

  ```cpp
  // 生产者：先写成员，再 release 存储指针 p
  int a = 10;
  x->i = 42;
  x->s = "hello";
  p.store(x, memory_order_release);
  
  // 消费者：consume 加载指针 p
  X* x = p.load(memory_order_consume);
  // —— 此后对 x->i/x->s 的访问，
  //    因为依赖于 x 的值，能看到正确内容。
  // 但，不保证能看到a的写入
  ```

**3. 自由序（Relaxed Ordering, `memory_order_relaxed`）**

- **特性**：
  
  - 仅保证原子性，无顺序约束
  - 允许编译器/处理器最大程度优化
  
- **限制操作只有非常少的顺序要求，存在风险**：
  
  ```c++
  void write_x_then_y() {
    x.store(true, std::memory_order_relaxed);  // ①
    y.store(true, std::memory_order_relaxed);  // ②
  }
  
  void read_y_then_x() {
    while(!y.load(std::memory_order_relaxed));  // ③
    if(x.load(std::memory_order_relaxed)) ++z;  // ④ 可能为false
  }
  
  int main()
  {
    x=false;
    y=false;
    z=0;
    std::thread a(write_x_then_y);
    std::thread b(read_y_then_x);
    a.join();
    b.join();
    assert(z.load()!=0);  // 5
  }
  ```
  - 断言可能触发：因为读取线程不能保证对象x和y的可见顺序，可能是先看到y值修改再看到x的修改，导致断言触发

**4. 释放序列（Release Sequence）**

- **释放序列定义**：释放操作后的原子`RMW(读-改-写)`操作链，保持同步传递性

  - **释放操作（`release`）**：任何对同一个原子对象的带有 `memory_order_release`、`memory_order_acq_rel` 或者 `memory_order_seq_cst` 语义的写操作，都是释放操作。
  - **读-改-写操作（`RMW`）**：像 `fetch_sub`、`fetch_add`、`exchange` 等，它们既读又写，也可以带上上述释放语义。

  从一次释放操作开始（比如最初的 `count.store(N, release)`），紧接着的任何数量的对同一原子对象的 `RMW` 操作——无论它们本身用的是哪种内存序（甚至 `relaxed`）——都**属于同一个释放序列**。

  换言之，只要它们都对同一个原子对象连续地做“写”相关操作，并且这条链的起点是一次显式的 release，那么这一串操作合起来就叫“释放序列”。

- **释放序列的规则：**
  - 任何跟在一次 `release` 操作后，对同一原子做 `RMW` 的操作，都会被视作这次 `release` 的延续；而之后对该原子的任何 `acquire-load`，都能看到这整个链条上最新的值，并与最初的 `release` 建立同步。


- **生产-消费模型示例**：

  ```c++
  std::atomic<int> count;
  
  // 生产者
  void populate_queue() {
    unsigned const N=20;
    queue_data.clear();
    for(unsigned i=0;i<N;++i)
    {
      queue_data.push_back(i);
    }
    count.store(N, std::memory_order_release);  // ① 初始释放
  }
  
  // 消费者
  void consume_queue_items() {
    int index;
    // ② RMW操作属于释放序列
    if ((index = count.fetch_sub(1, std::memory_order_acquire)) <= 0) {
      wait_for_more_items();
      return;
    }
    process(queue_data[index-1]);  // 安全访问
  }
  ```
  - 生产者做 `count.store(number_of_items, release)`；
  - 消费者 B 做 `count.fetch_sub(1, acquire)` —— 它看到 `N` 并同步了所有`queue_data`；
  - 消费者 C 也做 `count.fetch_sub(1, acquire)` —— 它虽然看到的是 B 修改后的 `N-1`，但是因为 B 的 `RMW` 属于生产者释放序列的一部分，所以 C 的 `acquire-load` 同样会“追溯”到第一次 release，保证在它访问队列元素前，所有`queue_data`已经被同步。

**上述示例中队列操作的释放顺序：**

> 图示占位：image-20250731180528297（原始本地图片未找到）

- 虚线表示的就是释放顺序
- 实线表示的是先行关系

#### **5.3.4 栅栏（Fences）**

**作用**：独立于特定内存地址的全局内存屏障

| 栅栏类型                            | 等效内存序             | 作用                     |
| ----------------------------------- | ---------------------- | ------------------------ |
| `std::atomic_thread_fence(release)` | `memory_order_release` | 阻止前方操作重排到栅栏后 |
| `std::atomic_thread_fence(acquire)` | `memory_order_acquire` | 阻止后方操作重排到栅栏前 |
| `std::atomic_thread_fence(acq_rel)` | `memory_order_acq_rel` | 同时具备两种特性         |

**示例**：

```c++
void write_x_then_y() {
  x.store(true, std::memory_order_relaxed);
  std::atomic_thread_fence(std::memory_order_release);  // 释放栅栏
  y.store(true, std::memory_order_relaxed);
}

void read_y_then_x() {
  while(!y.load(std::memory_order_relaxed));
  std::atomic_thread_fence(std::memory_order_acquire);  // 获取栅栏
  if(x.load(std::memory_order_relaxed)) ++z;  // 保证为true
}
```

#### **5.3.5 非原子操作排序**
- **基于线程内的先后顺序以及线程间的原子操作的先行行为，来确保线程间非原子操作的先行行为**：
  
  ```mermaid
  graph LR
    A[非原子操作] -->|单线程内| B[原子释放操作]
    B -->|同步于| C[原子获取操作]
    C -->|单线程内| D[非原子操作]
    A -->|线程间先行于| D
  ```
  
- **标准库同步原语实现原理**：
  
  - `mutex.lock()` ≈ 获取操作（`memory_order_acquire`）
  - `mutex.unlock()` ≈ 释放操作（`memory_order_release`）

```cpp
std::mutex m;
int        data;

// 线程 A
{
  std::lock_guard<std::mutex> lk(m);   // lock() 带 acquire 语义
  data = 42;                           // （1）非原子写，在 unlock() 序前
}                                     // unlock() 带 release 语义

// 线程 B
{
  std::lock_guard<std::mutex> lk(m);   // lock() 同样带 acquire
  int v = data;                        // （2）非原子读，在 lock() 后序
  // 由于 unlock() 同步至此处的 lock()，（1）就 happens-before（2）
}
```

> 通过精细控制内存序，可在保证正确性的前提下最大化并发性能，但需深入理解各内存序的语义及交互关系。

------

## 6 设计基于锁的并发数据结构

以下是针对6.1节“并发设计的意义”及6.1.1节“并发数据结构设计的指南”内容的客观整理笔记，严格依据原文进行解释和介绍：

---

### **6.1 并发设计的意义**

1. **目标**
   - 设计并发数据结构以支持多线程同时访问，允许线程执行相同或不同的操作。
   - 确保多线程环境下：
     - 无数据丢失或损毁。
     - 所有数据维持原样。
     - 无条件竞争（线程安全）。

2. **并发操作的安全性**
   - 多个线程执行**不同操作**时，并发访问通常是安全的。
   - 多个线程执行**相同操作**时，可能引发问题。

3. **核心矛盾**
   - 互斥量通过锁保护数据，但会限制并发：同一时间仅允许一个线程访问数据结构。
   - **串行化（Serialization）**：线程轮流访问数据，导致并发性降低。

4. **设计关键**
   - 减少锁的保护区域。
   - 减少序列化操作。
   - 提升真正的并发访问能力。

---

#### **6.1.1 并发数据结构设计的指南**
设计需考量两方面：**访问安全性**与**真正的并发性**。

**一、确保访问安全性（线程安全）**

1. **维护不变量（Invariants）**
   - 确保没有线程能看到数据结构“不变量”被破坏的中间状态。
2. **接口设计避免条件竞争**
   - 提供完整的原子操作函数，而非拆分步骤（避免组合操作引发竞争，如`stack`的`pop()`和`top()`）。
3. **异常安全**
   - 确保操作抛出异常时，数据结构的不变量仍保持有效状态。
4. **死锁预防**
   - 限制锁的作用范围。
   - 避免嵌套锁（防止多个锁的顺序冲突）。
5. **使用者限制**
   - **构造函数/析构函数**：普通的构造函数和析构函数需要独立访问数据结构，用户不得在构造完成前或析构结束后访问。
   - 特殊操作时（如赋值 `swap()`、拷贝构造），需保证这些操作在并发下安全（或独占访问）。
   - 即使线程操纵数据结构中有大量的函数，也要确保线程调用任意组合的函数时均安全。

**二、提升真正的并发性**

1. **关键设计问题**
   - 操作能否在锁范围外执行？
   - 能否用不同互斥量保护数据结构的不同区域？
   - 所有操作是否需同级互斥量保护？
   - 能否通过简单修改提升并发概率？
2. **设计指导思想**
   - **最小化序列化，最大化真实并发**。
   - 常见模式：
     - 允许多线程并发读，但写操作需串行（类似 `std::shared_mutex`）。
     - 支持多线程执行不同操作，相同操作需串行。
3. **基础实现方式**
   - 使用互斥量/锁保护数据（简单但可能限制并发），确保同一时间仅一个线程独占访问。

---
### 6.2 基于锁的并发数据结构

**基于锁的并发数据结构要求：**

- 需最小化锁持有时间
- 锁外操作禁止访问数据，避免条件竞争
- 使用多个互斥量时需防死锁（操作需获取多个锁时）

#### 6.2.1 线程安全栈（单锁实现）

```cpp
struct empty_stack: std::exception
{
  const char* what() const throw();
};

template<typename T>
class threadsafe_stack
{
private:
  std::stack<T> data;
  mutable std::mutex m;
public:
  threadsafe_stack(){}
  threadsafe_stack(const threadsafe_stack& other)
  {
    std::lock_guard<std::mutex> lock(other.m);
    data=other.data;
  }

  threadsafe_stack& operator=(const threadsafe_stack&) = delete;

  void push(T new_value)
  {
    std::lock_guard<std::mutex> lock(m);
    data.push(std::move(new_value));  // 1
  }
  std::shared_ptr<T> pop()
  {
    std::lock_guard<std::mutex> lock(m);
    if(data.empty()) throw empty_stack();  // 2
    std::shared_ptr<T> const res(
      std::make_shared<T>(std::move(data.top())));  // 3
    data.pop();  // 4
    return res;
  }
  void pop(T& value)
  {
    std::lock_guard<std::mutex> lock(m);
    if(data.empty()) throw empty_stack();
    value=std::move(data.top());  // 5
    data.pop();  // 6
  }
  bool empty() const
  {
    std::lock_guard<std::mutex> lock(m);
    return data.empty();
  }
};
```

**实现特性**：

1. 单个互斥量保护所有操作
2. 合并 `top()` 和 `pop()` 消除接口竞争
3. 异常安全分析：
   - 上锁/解锁操作无异常风险
   - `push()` 中 `data.push()` 异常由 `std::stack` 处理
   - `pop()` 中智能指针构造异常不影响栈状态
   - `data.pop()` 保证不抛异常

**缺陷**：

- 串行化访问限制并发性能
- 线程等待时需主动轮询（无阻塞机制）

#### 6.2.2 线程安全队列（锁+条件变量）

```cpp
template<typename T>
class threadsafe_queue
{
private:
  mutable std::mutex mut;
  std::queue<std::shared_ptr<T> > data_queue;
  std::condition_variable data_cond;
public:
  threadsafe_queue()
  {}

  void wait_and_pop(T& value)
  {
    std::unique_lock<std::mutex> lk(mut);
    data_cond.wait(lk,[this]{return !data_queue.empty();});
    value=std::move(*data_queue.front());  // 1
    data_queue.pop();
  }

  bool try_pop(T& value)
  {
    std::lock_guard<std::mutex> lk(mut);
    if(data_queue.empty())
      return false;
    value=std::move(*data_queue.front());  // 2
    data_queue.pop();
    return true;
  }

  std::shared_ptr<T> wait_and_pop()
  {
    std::unique_lock<std::mutex> lk(mut);
    data_cond.wait(lk,[this]{return !data_queue.empty();});
    std::shared_ptr<T> res=data_queue.front();  // 3
    data_queue.pop();
    return res;
  }

  std::shared_ptr<T> try_pop()
  {
    std::lock_guard<std::mutex> lk(mut);
    if(data_queue.empty())
      return std::shared_ptr<T>();
    std::shared_ptr<T> res=data_queue.front();  // 4
    data_queue.pop();
    return res;
  }

  void push(T new_value)
  {
    std::shared_ptr<T> data(
    std::make_shared<T>(std::move(new_value)));  // 5
    std::lock_guard<std::mutex> lk(mut);
    data_queue.push(data);
    data_cond.notify_one();
  }

  bool empty() const
  {
    std::lock_guard<std::mutex> lk(mut);
    return data_queue.empty();
  }
};
```

**改进点**：

1. 添加条件变量 `data_cond` 支持阻塞等待
2. `push()` 后调用 `notify_one()` 唤醒消费者
3. 异常安全增强 ：避免等待线程锁住后，在调用变量构造函数时抛出异常，导致元素未正常弹出，而其它等待线程也不会被唤醒，使得要弹出的元素永远留在容器中。
   - 队列存储 `std::shared_ptr<T>` 而非直接存储 `T`
   - `push()` 预先构造智能指针（锁外执行内存分配）
   - `pop()` 仅拷贝指针或移动指针指向的元素（消除构造异常风险）

#### 6.2.3 线程安全队列（细粒度锁 + 条件变量）
```cpp
template<typename T>
class threadsafe_queue
{
private:
  struct node
  {
    std::shared_ptr<T> data; // 数据指针
    std::unique_ptr<node> next; // 下一节点
  };

  std::mutex head_mutex;
  std::unique_ptr<node> head;
    
  std::mutex tail_mutex;
  node* tail;
  std::condition_variable data_cond;
    
private:
  node* get_tail()
  {
    std::lock_guard<std::mutex> tail_lock(tail_mutex);
    return tail;
  }

  std::unique_ptr<node> pop_head()  // 删除头结点
  {
    std::unique_ptr<node> old_head=std::move(head);
    head=std::move(old_head->next);
    return old_head;
  }

  std::unique_lock<std::mutex> wait_for_data()  // 等待队列中有数据弹出
  {
    std::unique_lock<std::mutex> head_lock(head_mutex);
    data_cond.wait(head_lock,[&]{return head.get()!=get_tail();});
    return std::move(head_lock);  // 将锁的实例返回给调用者
  }

  std::unique_ptr<node> wait_pop_head()
  {
    std::unique_lock<std::mutex> head_lock(wait_for_data());  // 持有接口返回的锁
    return pop_head();
  }

  std::unique_ptr<node> wait_pop_head(T& value)
  {
    std::unique_lock<std::mutex> head_lock(wait_for_data());  
    value=std::move(*head->data);
    return pop_head();
  }
    
  std::unique_ptr<node> try_pop_head()
  {
    std::lock_guard<std::mutex> head_lock(head_mutex);
    if(head.get()==get_tail())
    {
      return std::unique_ptr<node>();
    }
    return pop_head();
  }

  std::unique_ptr<node> try_pop_head(T& value)
  {
    std::lock_guard<std::mutex> head_lock(head_mutex);
    if(head.get()==get_tail())
    {
      return std::unique_ptr<node>();
    }
    value=std::move(*head->data);
    return pop_head();
  }
public:
  threadsafe_queue():
    head(new node),tail(head.get())
  {}
  threadsafe_queue(const threadsafe_queue& other)=delete;
  threadsafe_queue& operator=(const threadsafe_queue& other)=delete;
    
  std::shared_ptr<T> wait_and_pop()
  {
    std::unique_ptr<node> const old_head=wait_pop_head();
    return old_head->data;
  }

  void wait_and_pop(T& value)
  {
    std::unique_ptr<node> const old_head=wait_pop_head(value);
  }
    
  std::shared_ptr<T> try_pop()
  {
    std::unique_ptr<node> old_head=try_pop_head();
    return old_head?old_head->data:std::shared_ptr<T>();
  }

  bool try_pop(T& value)
  {
    std::unique_ptr<node> const old_head=try_pop_head(value);
    return old_head;
  }
    
  bool empty()
  {
    std::lock_guard<std::mutex> head_lock(head_mutex);
    return (head.get()==get_tail());
  }
    
public:
  void push(T new_value)
  {
    std::shared_ptr<T> new_data(
    std::make_shared<T>(std::move(new_value)));
    std::unique_ptr<node> p(new node);
    {
      std::lock_guard<std::mutex> tail_lock(tail_mutex);
      tail->data=new_data;
      node* const new_tail=p.get();
      tail->next=std::move(p);
      tail=new_tail;
    }
    data_cond.notify_one();
  }
};
```

1. **数据结构改造**：
   - 单链表结构（头指针 `head` + 尾指针 `tail`）
   - 引入虚拟尾节点（dummy node）分离头尾访问
     - 无虚拟节点时：
       - 当队列中只有一个元素时，`head==tail`，所以`head->next`和`tail->next`是同一个对象
       - `push()`会访问`tail->next`，`pop()`会访问`head->next`，此时用细粒度锁区分`head`和`tail`就没意义了，因为这时两个锁都保护了同一个节点
   
2. **锁策略**：
   
   - `head_mutex` 保护头指针和 `pop` 操作
   - `tail_mutex` 保护尾指针和 `push` 操作
   - 关键辅助函数`get_tail()`： 安全获取尾指针，且获取后直接释放锁，减少锁占用时间。
     ```cpp
     node* get_tail() { 
       std::lock_guard<std::mutex> lock(tail_mutex);
       return tail;
     }
     ```
   
3. **并发写优势**：
   - `push()` 仅需 `tail_mutex`，不冲突 `pop` 操作
   - 内存分配（`std::make_shared`）在锁外执行

4. **阻塞等待**：
   
   - 添加条件变量 `data_cond`
   - 等待机制实现要点：
     - `wait_for_data()` 内部持有锁，并调用`get_tail()`进行空队列判断，最后返回已上锁的 `head_mutex`
     - `wait_pop_head()` 在锁保护下操作数据
     - 引用参数版本在锁内完成数据移动，保证当移动构造抛出异常时，不会影响到队列结构（还未调用`pop_head()`）
   
5. **不变量保障**：
   
   - `tail->next == nullptr`
   - `head == tail` 标识空队列
   -  `tail`永不指向真实数据节点（指向虚拟节点）
   
   > **不变量**是对共享状态合法性的一种全局约束，保证该状态在任何线程观察到时都成立（保证数据一致性）

------

### 6.3 设计更复杂的数据结构
#### 6.3.1 线程安全查询表（细粒度锁实现）

```cpp
template<typename Key,typename Value,typename Hash=std::hash<Key> >
class threadsafe_lookup_table
{
private:
  class bucket_type
  {
  private:
    typedef std::pair<Key,Value> bucket_value;
    typedef std::list<bucket_value> bucket_data;
    typedef typename bucket_data::iterator bucket_iterator;

    bucket_data data;
    mutable std::shared_mutex mutex;  // 1

    bucket_iterator find_entry_for(Key const& key) const  // 2
    {
      return std::find_if(data.begin(),data.end(),
      [&](bucket_value const& item)
      {return item.first==key;});
    }
  public:
    Value value_for(Key const& key,Value const& default_value) const;
    void add_or_update_mapping(Key const& key,Value const& value);
    void remove_mapping(Key const& key);
  };

  std::vector<std::unique_ptr<bucket_type> > buckets;  // 6
  Hash hasher;

  bucket_type& get_bucket(Key const& key) const  // 7
  {
    std::size_t const bucket_index=hasher(key)%buckets.size();
    return *buckets[bucket_index];
  }

public:
  typedef Key key_type;
  typedef Value mapped_type;

  typedef Hash hash_type;
  threadsafe_lookup_table(
    unsigned num_buckets=19,Hash const& hasher_=Hash()):
    buckets(num_buckets),hasher(hasher_)
  {
    for(unsigned i=0;i<num_buckets;++i)
    {
      buckets[i].reset(new bucket_type);
    }
  }

  threadsafe_lookup_table(threadsafe_lookup_table const& other)=delete;
  threadsafe_lookup_table& operator=(
    threadsafe_lookup_table const& other)=delete;

  Value value_for(Key const& key,
                  Value const& default_value=Value()) const
  {
    return get_bucket(key).value_for(key,default_value);  // 8
  }

  void add_or_update_mapping(Key const& key,Value const& value)
  {
    get_bucket(key).add_or_update_mapping(key,value);  // 9
  }

  void remove_mapping(Key const& key)
  {
    get_bucket(key).remove_mapping(key);  // 10
  }
};
```

1. **分桶策略**：
   
   - 固定数量桶（默认19个质数桶）
   - 每个桶包含：
     - `std::list<std::pair<Key, Value>>` 存储键值对
     - `std::shared_mutex` 支持读写并发
   
2. **关键操作**：
   
   - **查找值**：
     ```cpp
     Value bucket_type::value_for(Key const& key, Value default_value) const {
       std::shared_lock lock(mutex); // 共享锁（多读）
       auto it = find_entry_for(key); // 线性查找
       return (it == data.end()) ? default_value : it->second;
     }
     ```
   - **添加/更新**：
     ```cpp
     void bucket_type::add_or_update_mapping(Key const& key, Value const& value) {
       std::unique_lock lock(mutex); // 独占锁（单写）
       auto it = find_entry_for(key);
       if (it == data.end()) data.push_back({key, value});
       else it->second = value;
     }
     ```
   - **删除**：
     
     ```cpp
     void bucket_type::remove_mapping(Key const& key) {
       std::unique_lock lock(mutex);
       auto it = find_entry_for(key);
       if (it != data.end()) data.erase(it);
     }
     ```
   
3. **全局快照**：
   - 依次锁定所有桶（避免死锁：固定顺序）
   - 复制数据到`std::map`返回
     ```cpp
     std::map<Key, Value> get_map() const {
       std::vector<std::unique_lock<std::shared_mutex>> locks;
       for (auto& bucket : buckets) locks.emplace_back(bucket->mutex);
       std::map<Key, Value> res;
       for (auto& bucket : buckets) 
         for (auto& [k, v] : bucket->data) res.insert({k, v});
       return res;
     }
     ```

**并发优势**：

- 不同桶的操作完全并行
- 同桶内：多线程读单线程写（`std::shared_mutex`）

**异常安全**：

- 读操作：无数据修改（安全）
- 写操作：链表的`erase`，`push_back`操作保证强异常安全

#### 6.3.2 线程安全链表（每节点独立锁）

```cpp
template<typename T>
class threadsafe_list
{
  struct node {
    std::mutex m;               // 节点专属互斥量
    std::shared_ptr<T> data;    // 共享数据指针
    std::unique_ptr<node> next; // 独占所有权指向下一节点
    node():next(){}
    node(T const& value):data(std::make_shared<T>(value)){}
  };  
  node head;
public:
  threadsafe_list()
  {}

  ~threadsafe_list()
  {
    remove_if([](node const&){return true;});
  }

  threadsafe_list(threadsafe_list const& other)=delete;
  threadsafe_list& operator=(threadsafe_list const& other)=delete;

  void push_front(T const& value)
  {
    std::unique_ptr<node> new_node(new node(value));  // 4
    std::lock_guard<std::mutex> lk(head.m);
    new_node->next=std::move(head.next);  // 5
    head.next=std::move(new_node);  // 6
  }

  template<typename Function>
  void for_each(Function f);

  template<typename Predicate>
  std::shared_ptr<T> find_first_if(Predicate p);

  template<typename Predicate>
  void remove_if(Predicate p);
};
```

1. **安全遍历（手递手锁）**：
   
   ```cpp
   template<typename Function>
   void threadsafe_list::for_each(Function f) {
     node* current = &head;
     std::unique_lock lk(head.m);
     while (node* next = current->next.get()) {
       std::unique_lock next_lk(next->m); // 锁定下一节点
       lk.unlock();                       // 释放当前锁
       f(*next->data);                    // 处理数据
       current = next;
       lk = std::move(next_lk);           // 所有权转移
     }
   }
   ```
   
2. **条件查找**：
   ```cpp
   template<typename Predicate>
   std::shared_ptr<T> threadsafe_list::find_first_if(Predicate p) {
     node* current = &head;
     std::unique_lock lk(head.m);
     while (node* next = current->next.get()) {
       std::unique_lock next_lk(next->m);
       lk.unlock();
       if (p(*next->data)) return next->data; // 找到即返回
       current = next;
       lk = std::move(next_lk);
     }
     return nullptr;
   }
   ```

3. **安全删除**：
   ```cpp
   template<typename Predicate>
   void threadsafe_list::remove_if(Predicate p) {
     node* current = &head;
     std::unique_lock lk(head.m);
     while (node* next = current->next.get()) {
       std::unique_lock next_lk(next->m);
       if (p(*next->data)) {                  // 满足删除条件
         auto old_next = std::move(current->next);
         current->next = std::move(next->next); // 链表解链
         next_lk.unlock();                    // 提前释放锁
       } else {
         lk.unlock();
         current = next;
         lk = std::move(next_lk);
       }
     }
   }
   ```

**安全保证**：

- 无死锁：严格按链表顺序上锁
- 无条件竞争：
  - 删除节点时持有前一节点的独占锁
  - `std::unique_ptr`自动管理节点生命周期
- 异常安全：
  - 数据操作在锁保护范围内
  - 内存自动释放

**并发性能：**

- 每节点有独立锁，同一时间内，不同线程在不同节点上工作，并发概率大

**设计局限**：

- 互斥量必须按顺序上锁，不支持随机访问迭代器
- 长链表遍历性能受串行上锁制约，当线程耗费大量的时间对一个特殊节点进行处理，其他线程就必须等待这个处理完成

------

## 7 设计无锁的并发数据结构

### 7.1 定义和意义

#### 7.1.1 非阻塞数据结构
* **核心定义**：
  - 不使用阻塞库函数（如互斥锁、条件变量）的数据结构和算法
  - 线程不会被操作系统完全挂起
* **典型示例**：自旋锁
  
  - 通过`std::atomic_flag`实现
  - `lock()`使用循环调用`test_and_set()`（非阻塞）
  - **关键局限**：虽非阻塞但并非无锁（仍属锁机制）
  
  ```cpp
  class spinlock_mutex
  {
    std::atomic_flag flag;
  public:
    spinlock_mutex():
      flag(ATOMIC_FLAG_INIT)
    {}
    void lock()
    {
      while(flag.test_and_set(std::memory_order_acquire));
    }
    void unlock()
    {
      flag.clear(std::memory_order_release);
    }
  };
  ```

#### 7.1.2 无锁数据结构
* **核心特性**：
  
  - 允许多线程并发访问，**无锁数据结构**不依赖互斥锁，而用原子操作＋自旋重试来维护一致性
  - 系统整体总有某个线程在向前推进：即使某个线程被暂停，其它线程依旧能完成自己的操作。它保证“整体进展性”。
  
* **实现机制**：
  
  - 依赖"比较/交换"(`CAS`)操作循环，当检测到冲突时尝试恢复状态。
  - 无需锁住整个数据结构，也不会发生因线程挂起而导致的全局阻塞
  
  ```cpp
  do {
      old = A.load(); // 先读共享变量 A
      new = f(old);   // 计算期望的新值 new 
      
    // 用CAS试图把A从old更新到new; 若失败,说明有其它线程修改了A,重读old后重试 
  } while (!A.compare_exchange_weak(old, new)); 
  ```
  
* **潜在问题**：
  
  - 线程可能"饥饿"：某些线程因为竞争激烈，`CAS` 总是失败，长时间得不到执行机会
  - 非无等待结构：需要设计更复杂的数据结构和算法，确保每个线程在有限步内完成

#### 7.1.3 无等待数据结构
* **严格定义**：
  - 首先满足无锁特性，并且每个线程的操作在有限步骤内完成 （大多数`CAS`循环实现不满足此要求）
  - 必须确保每次执行的操作都是一次性的，并且当前线程中的操作不会影响其他线程的操作

#### 7.1.4 无锁数据结构的利与弊
| **优势**                       | **劣势**                                                     |
| ------------------------------ | ------------------------------------------------------------ |
| **最大化并发**：避免线程阻塞   | **实现复杂度**：需维护不变量和顺序                           |
| **鲁棒性**：线程终止不破坏数据 | **活锁风险**：操作冲突导致循环重试                           |
| **无死锁**：不依赖锁机制       | **性能开销**：原子操作慢于非原子操作，"乒乓缓存"问题（高频原子访问） |

> 设计前必须评估性能指标（最坏等待时间/平均延迟/总执行时间）

### 7.2 无锁数据结构示例
#### 7.2.1 无锁线程安全栈
**带有节点泄露的无锁栈：**

```c++
template<typename T>
class lock_free_stack
{
private:
  struct node
  {
    std::shared_ptr<T> data;  // 1 指针获取数据
    node* next;

    node(T const& data_):
      data(std::make_shared<T>(data_))  // 2 让std::shared_ptr指向新分配出来的T
    {}
  };

  std::atomic<node*> head;
public:
  void push(T const& data)
  {
    node* new_node = new node(data);          // 创建新节点
    new_node->next = head.load();             // 设置next指向当前head
    while(!head.compare_exchange_weak(        // CAS更新head
        new_node->next, new_node)); 
  }
  std::shared_ptr<T> pop()
  {
    node* old_head=head.load();
    while(old_head && // 3 在解引用前检查old_head是否为空指针
      !head.compare_exchange_weak(old_head,old_head->next));
    return old_head ? old_head->data : std::shared_ptr<T>();  // 4
  }
};
```
- 多线程pop时可能访问已删除节点（悬空指针）
- 节点弹出时未释放内存，导致内存泄漏

#### 7.2.2 引用计数进行内存管理
**解决内存泄露问题**：

```c++
std::atomic<unsigned> threads_in_pop;  // 正在执行pop的线程计数，每有一个线程调用pop()就+1

void try_reclaim(node* old_head)
{
  if(threads_in_pop==1)  // 仅当前线程访问
    {
      auto nodes_to_delete = get_node_to_delete(); // 获取待删除列表  
      if(!--threads_in_pop)  // 再次判断是否只有一个线程调用
      {
        delete_nodes(nodes_to_delete);  // 安全删除列表中的节点
      }
      else if(nodes_to_delete)
      {
         chain_pending_nodes(nodes_to_delete);  // 重新添加回待删除列表
      }
      delete old_head;  // 同时可以删除还未加入列表的待删除节点
    }
    else
    {
      chain_pending_node(old_head);  // 将待删除节点添加到列表
      --threads_in_pop;
  }
}
```
**缺陷**：高并发时`threads_in_pop`变量可能永远不为1，待删除链表可能无限增长，内存泄露依旧存在

#### 7.2.3 风险指针(Hazard Pointer)
**核心机制**：
1. 线程访问节点前注册风险指针
2. 删除节点前检查是否被任何风险指针引用
3. 无引用时安全删除

**具体实现**：

```c++
std::shared_ptr<T> pop()
{
  std::atomic<void*>& hp=get_hazard_pointer_for_current_thread(); // 返回风险指针的引用（每个线程都有自己的风险指针）
  node* old_head=head.load();
  do
  {
    node* temp;
    do  // 1 直到将风险指针设为head指针
    {
      temp=old_head;
      hp.store(old_head);
      old_head=head.load();
    } while(old_head!=temp);
  }
  while(old_head &&
    !head.compare_exchange_strong(old_head,old_head->next));
    
  hp.store(nullptr);  // 2 当声明完成，清除风险指针
  std::shared_ptr<T> res;
  if(old_head)
  {
    res.swap(old_head->data);
    if(outstanding_hazard_pointers_for(old_head))  // 遍历风险指针链表进行检查，看是否有其引用
    {
      reclaim_later(old_head);  // 将其添加到链表中，之后再进行回收
    }
    else
    {
      delete old_head;  // 直接删除节点
    }
    delete_nodes_with_no_hazards();  // 遍历待删除链表，删除没有被任何风险指针引用的节点
  }
  return res;
}
```

- **风险指针的实现：**

  ```cpp
  unsigned const max_hazard_pointers=100;
  struct hazard_pointer
  {
    std::atomic<std::thread::id> id;
    std::atomic<void*> pointer;
  };
  hazard_pointer hazard_pointers[max_hazard_pointers];
  
  class hp_owner
  {
    hazard_pointer* hp;
  
  public:
    hp_owner(hp_owner const&)=delete;
    hp_owner operator=(hp_owner const&)=delete;
    hp_owner():
      hp(nullptr)
    {
      for(unsigned i=0;i<max_hazard_pointers;++i)
      {
        std::thread::id old_id;
        if(hazard_pointers[i].id.compare_exchange_strong(  // 6 尝试声明风险指针的所有权
           old_id,std::this_thread::get_id()))
        {
          hp=&hazard_pointers[i];
          break;  // 7
        }
      }
      if(!hp)  // 1
      {
        throw std::runtime_error("No hazard pointers available");
      }
    }
  
    std::atomic<void*>& get_pointer()
    {
      return hp->pointer;
    }
  
    ~hp_owner()  // 2
    {
      hp->pointer.store(nullptr);  // 8
      hp->id.store(std::thread::id());  // 9
    }
  };
  
  std::atomic<void*>& get_hazard_pointer_for_current_thread()  // 3
  {
    thread_local static hp_owner hazard;  // 4 每个线程都有自己的风险指针
    return hazard.get_pointer();  // 5
  }
  ```

#### 7.2.4 对风险指针的回收策略

上述实现虽然很简单，也的确安全的回收了删除的节点，不过增加了很多开销。遍历风险指针数组需要检查`max_hazard_pointers`个原子变量，并且每次`pop()`调用时，都需要再检查一遍。原子操作很耗时，所以`pop()`成为了性能瓶颈，不仅需要遍历节点的风险指针链表，还要遍历等待删除链表上的每一个节点。因此，我们需要更好的方法来对风险指针进行回收。

可以使用`std::shared_ptr<node>`代替上述的`node*`来记录节点，以此利用智能指针特性自动进行引用计数与回收，不需要我们维护一套风险指针，结构大致如下：

```cpp
template<typename T>
class lock_free_stack
{
private:
  struct node
  {
    std::shared_ptr<T> data;
    std::shared_ptr<node> next;
    node(T const& data_):
      data(std::make_shared<T>(data_))
    {}
  };

  std::shared_ptr<node> head;
public:
  void push(T const& data)
  {
    std::shared_ptr<node> const new_node=std::make_shared<node>(data);
    new_node->next=head.load();
    while(!std::atomic_compare_exchange_weak(&head,
        &new_node->next,new_node));
  }
  std::shared_ptr<T> pop()
  {
    std::shared_ptr<node> old_head=std::atomic_load(&head);
    while(old_head && !std::atomic_compare_exchange_weak(&head,
        &old_head,old_head->next));
    if (old_head){
      std::atomic_store(&old_head->next, std::shared_ptr<node>());
      return old_head->data;
    }
    return std::shared_ptr<T>();
  }
  ~lock_free_stack(){
    while(pop());
  }
};
```

但是，对`std::shared_ptr<>`使用无锁原子操作的实现不仅很少见，而且能为其使用一致性的原子操作也很难。而且在一些情况下，使用`std::shared_ptr<>`实现的结构并非无锁（可以用`std::atomic_is_lock_free(&some_shared_ptr)`判断当前平台是否支持），因此需要我们手动管理引用计数。

**对每个节点使用两个引用计数--内部计数和外部计数，手动管理风险指针引用计数**：

```c++
template<typename T>
class lock_free_stack
{
private:
  struct node;

  struct counted_node_ptr  
  {
    int external_count; // 外部引用计数
    node* ptr;
  };

  struct node
  {
    std::shared_ptr<T> data;
    std::atomic<int> internal_count;  // 内部引用计数
    counted_node_ptr next;  // 3

    node(T const& data_):
      data(std::make_shared<T>(data_)),
      internal_count(0)
    {}
  };

  std::atomic<counted_node_ptr> head;  // 4
    
private:
  void increase_head_count(counted_node_ptr& old_counter)
  {
    counted_node_ptr new_counter;
    do
    {
      new_counter=old_counter;
      ++new_counter.external_count;
    }
    while(!head.compare_exchange_strong(old_counter,new_counter));  //CAS操作正确添加引用计数
    old_counter.external_count=new_counter.external_count;
  }

public:
  ~lock_free_stack()
  {
    while(pop());
  }

  void push(T const& data)  // 5
  {
    counted_node_ptr new_node;
    new_node.ptr=new node(data);
    new_node.external_count=1;
    new_node.ptr->next=head.load();
    while(!head.compare_exchange_weak(new_node.ptr->next,new_node)); // CAS更新head
  }
    
  std::shared_ptr<T> pop()
  {
    counted_node_ptr old_head=head.load();
    for(;;)
    {
      increase_head_count(old_head);
      node* const ptr=old_head.ptr;  // 引用计数已增加，可安全解引用指针
      if(!ptr)
      {
        return std::shared_ptr<T>();
      }
      if(head.compare_exchange_strong(old_head,ptr->next))  // 尝试将old_head从栈中移除
      {
        //CAS成功，拥有对应节点的所有权
        std::shared_ptr<T> res;
        res.swap(ptr->data);  // 和data进行交换
        // 减去当前线程的old_head引用和head指针的引用后，剩余的外部引用计数（其它线程）
        int const count_increase=old_head.external_count-2;  

        if(ptr->internal_count.fetch_add(count_increase)==  // 将外部计数累加到内部计数
           -count_increase)
        {
          delete ptr;
        }

        return res;  // 数据返回
      }
      else if(ptr->internal_count.fetch_sub(1)==1) //CAS失败，说明该节点已被其它线程删除。释放前内部引用计数-1
      {
        delete ptr;  // 内部引用计数为0，释放内存
      }
    }
  }
};
```

1. **外部计数 (`external_count`)**

- **作用**：管理从栈结构本身发出的引用
- **包含的引用**：栈顶指针 head 的引用（1 个），线程临时获取的引用（执行 pop 时增加的引用）

2. **内部计数 (`internal_count`)**

- **作用**：管理节点被弹出后的临时引用
- **包含的引用**：其他线程尝试访问时的临时引用

3. **为什么需要分离计数？**
   - **解决并发弹出竞争**：多个线程同时弹出同一个节点时，只有一个线程能成功获取数据所有权。
     - 外部计数确保尝试访问的线程安全获取节点
     - 内部计数管理成功弹出后的数据所有权（此时内部`data`已被`swap`）
   - **安全的内存回收**：确定没有线程持有节点的引用时，释放内存
     - 外部计数归零 → 节点已从栈中移除
     - 内部计数归零 → 所有还持有引用的线程已完成操作，可以安全回收内存

#### 7.2.5 内存序优化

**无锁栈（分离引用计数版）的优化策略**：

- `push()`: 
  
  - `head.load()`使用`memory_order_relaxed`
  - `CAS`成功使用`memory_order_release`
  
  ```cpp
  void push(T const& data)
  {
    counted_node_ptr new_node;
    new_node.ptr=new node(data);
    new_node.external_count=1;
    new_node.ptr->next=head.load(std::memory_order_relaxed)
    while(!head.compare_exchange_weak(new_node.ptr->next,new_node,
      std::memory_order_release,std::memory_order_relaxed));
  }
  ```
  
- `pop()`:
  
  - 对`head.load()`的内存序设置并不妨碍后续分析，现在就可以使用`std::memory_order_relaxed`
  - `increase_head_count()`中`CAS`成功时使用`memory_order_acquire`，与`push()`中的`CAS`进行同步，保证数据完整性
  
  ```cpp
  void increase_head_count(counted_node_ptr& old_counter)
  {
    ...
    while(!head.compare_exchange_strong(old_counter,new_counter,
          std::memory_order_acquire,std::memory_order_relaxed));
    ...
  }
  ```
  
  - `head.compare_exchange_strong()`成功/失败时都使用`memory_order_releaxed`，因为前面的`increase_head_count`已确定了数据的完整性
  - `CAS`成功分支的`internal_count.fetch_add`使用`memory_order_release`，在删除节点前，使用`internal_count.load`操作，并设置`memory_order_acquire`内存序，使得`delete ptr`与`res.swap(ptr->data)`进行同步，保证数据交换前指针未被释放
  - 不再`CAS`失败分支的`ptr->internal_count.fetch_add`中使用`memory_order_acquire`来进行同步，是因为最终只会有一个线程删除节点，只对要删除节点的线程进行同步即可。因此这里可以使用`memory_order_releaxed`
  
  ```cpp
  std::shared_ptr<T> pop()
  {
  counted_node_ptr old_head=
     head.load(std::memory_order_relaxed);
  for(;;)
  {
    increase_head_count(old_head);
    std::shared_ptr<T> res;
    res.swap(ptr->data);
    if(head.compare_exchange_strong(old_head,ptr->next,
                                    std::memory_order_relaxed))
    {
  	...
      if(ptr->internal_count.fetch_add(count_increase,
            std::memory_order_release)==-count_increase)
      {
        delete ptr;
      }
  
      return res;
    }
    else if(ptr->internal_count.fetch_add(-1,
                 std::memory_order_relaxed)==1)
    {
      ptr->internal_count.load(std::memory_order_acquire);
      delete ptr;
    }
  }
  }
  ```

#### 7.2.6 无锁队列实现 `//TODO`
**关键挑战**：

- push/pop操作不同端，需保证两端修改可见性
- 多线程push时tail竞争

**解决方案**：
1. **引用计数管理**：
   ```c++
   struct counted_node_ptr {
       int external_count;
       node* ptr;
   };
    
   struct node_counter {
       unsigned internal_count:30;
       unsigned external_counters:2;  // 外部计数器统计
   };
   ```

2. **线程互助机制**：
   ```c++
   void push(T new_value) {
       // ...
       if(!old_tail.ptr->next.compare_exchange_strong(old_next, new_next)) {
           // 协助其他线程完成操作
           set_new_tail(old_tail, old_next);
       }
   }
    
   void set_new_tail(counted_node_ptr &old_tail, counted_node_ptr const &new_tail) {
       // 协助更新tail
   }
   ```

**队列特点**：
- 使用带引用计数的原子头尾指针
- 引入虚拟节点(dummy node)分隔操作
- 线程发现竞争时协助其他线程完成操作
- 严格的内存序保证操作可见性

------


