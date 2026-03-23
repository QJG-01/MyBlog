---
title: C++多线程与并发（2/5）共享数据与同步机制
published: 2026-03-16T22:55:00+08:00
tags:
  - C++
  - 共享数据
  - 互斥锁
  - 条件变量
  - 同步
category: C++并发
---

## 3 共享数据

### 3.1 共享数据的问题

1. **只读 vs 修改**：
   - 只读共享数据：无任何问题
   - 修改共享数据：导致潜在问题

2. **不变量（Invariants）概念**：
   - 数据结构必须保持的恒真条件（如双向链表的前后指针一致性）
   - 修改操作可能临时破坏不变量
   - 破坏期间被其他线程访问会导致未定义行为

#### 3.1.1 条件竞争
1. **基本定义**：
   - 多个线程并发访问共享数据
   - 程序行为取决于线程执行顺序

2. **分类**：
   | 类型     | 特点           | 影响                             |
   | -------- | -------------- | -------------------------------- |
   | 良性竞争 | 不变量保持完整 | 结果可接受（如向队列添加元素）   |
   | 恶性竞争 | 破坏不变量     | 导致未定义行为（如双向链表损坏） |

3. **数据竞争**：
   - 恶性竞争的特例：多个线程并发修改同一独立对象
   - C++标准定义为未定义行为

4. **特征**：
   - 低概率复现
   - 时间敏感性（调试模式可能隐藏问题）
   - 负载增加时出现概率增大

#### 3.1.2 避免恶性条件竞争
1. **互斥量（Mutex）**：
   - 确保修改操作原子性
   - 其他线程只能看到修改前或修改后的状态

2. **无锁编程**：
   - 重新设计数据结构
   - 保证修改操作序列的原子性
   - 实现难度大，需处理内存模型细节

3. **软件事务内存（`STM`）**：
   - 事务日志记录操作序列
   - 原子提交修改（类似数据库事务）
   - C++标准未直接支持（有技术规范）

------

### 3.2 使用互斥量

#### 3.2.1 互斥量的作用
- 保护共享数据，防止**条件竞争**和**数据不变性破坏**
- 访问共享数据前加锁，访问结束后解锁
- 同一时间只允许一个线程持有锁

#### 3.2.2 `std::mutex` 基础用法
```cpp
#include <mutex>

std::mutex mtx;

void safe_increment(int& counter) {
    mtx.lock();    // 手动加锁
    ++counter;     // 临界区操作
    mtx.unlock();  // 手动解锁（不推荐）
}
```

#### 3.2.3 `RAII` 模式

资源获取即初始化，构造时自动加锁，析构时自动解锁（即使发生异常）

```cpp
void safe_increment(int& counter) {
    std::lock_guard<std::mutex> guard(mtx); // 构造时自动加锁
    ++counter; 
    // 析构时自动解锁（即使发生异常）
}
```

- **C++17 改进**：自动推导类型

```cpp
// 模板参数推导
std::lock_guard guard(mtx); // C++17 自动推导类型

// std::scoped_lock（多互斥量首选，同时锁住多个互斥量）
std::scoped_lock guard(mtx1, mtx2); // C++17
```

---

#### 3.2.4 保护共享数据的正确方式
**错误示例：暴露内部引用**

```cpp
class DataWrapper {
private:
    Data data;
    std::mutex mtx;
public:
    template<typename Func>
    void process(Func f) {
        std::lock_guard<std::mutex> lk(mtx);
        f(data); // 危险！可能泄露data的引用
    }
};

Data* unprotected;
void malicious(Data& d) {
    unprotected = &d; // 获取受保护数据的引用
}

// 使用
DataWrapper wrapper;
wrapper.process(malicious);
unprotected->modify(); // 绕过锁直接访问！
```

**关键原则**：

- 切勿将受保护数据的指针/引用传递到锁作用域之外
- 确保成员函数不返回内部数据的指针/引用

---

#### 3.2.5 接口设计避免条件竞争
1. **std::stack 的线程安全问题**

```cpp
std::stack<int> s;

// 不安全的使用方式
if (!s.empty()) {
    int value = s.top(); // 可能已被其他线程pop
    s.pop();
    use(value);
}
```

2. **线程安全栈实现**

```cpp
template<typename T>
class ThreadSafeStack {
private:
    std::stack<T> data;
    mutable std::mutex mtx;
  
public:
    // 1 通过引用参数返回
    void pop(T& value) {
        std::lock_guard<std::mutex> lock(mtx);
        if(data.empty()) throw EmptyStack();
        value = data.top();
        data.pop();
    }
  
    // 2 返回shared_ptr
    std::shared_ptr<T> pop() {
        std::lock_guard<std::mutex> lock(mtx);
        if(data.empty()) throw EmptyStack();
        auto res = std::make_shared<T>(data.top());
        data.pop();
        return res;
    }
  
};
```

---

#### 3.2.6 死锁处理

**死锁场景：**需要同时获取两个对象才能开始任务，如swap操作

```mermaid
graph LR
    A[线程A: 持有锁M1] -->|请求锁M2| B[线程B: 持有锁M2]
    B -->|请求锁M1| A
```

**解决方案：**

1. **交换操作中使用`std::lock()`和`std::lock_guard`**

```cpp
class some_big_object;
void swap(some_big_object& lhs,some_big_object& rhs);
class X
{
private:
  some_big_object some_detail;
  std::mutex m;
public:
  X(some_big_object const& sd):some_detail(sd){}

  friend void swap(X& lhs, X& rhs)
  {
    if(&lhs == &rhs) return;
  
    // 同时锁定两个互斥量（避免死锁）
    std::lock(lhs.mtx, rhs.mtx); 
  
    // 使用adopt_lock参数让lock_guard接管已锁定的互斥量
    std::lock_guard<std::mutex> lock_a(lhs.mtx, std::adopt_lock);
    std::lock_guard<std::mutex> lock_b(rhs.mtx, std::adopt_lock);
  
    swap(lhs.data, rhs.data);
  }
};
```

2. **使用C++17的 `std::scoped_lock`**

```cpp
void swap(X& lhs, X& rhs) {
    if(&lhs == &rhs) return;
    std::scoped_lock guard(lhs.mtx, rhs.mtx); // 同时锁住两个互斥量
    swap(lhs.data, rhs.data);
}
```

#### 3.2.7 避免死锁的建议
1. **避免嵌套锁**：一个线程只持有一个锁
2. **避免在持有锁时调用外部代码**：外部程序可能做任何事情，包括获取锁
3. **固定顺序获取锁**：所有线程按相同顺序获取锁
4. **使用层次锁**：为锁分配层级编号

```cpp
//层次锁实现
class HierarchicalMutex {
    std::mutex internal_mutex;
    unsigned long const hierarchy_value;
    unsigned long previous_hierarchy_value;
    static thread_local unsigned long this_thread_hierarchy_value;

    void check_for_hierarchy_violation() {
        if(this_thread_hierarchy_value <= hierarchy_value) 
            throw std::logic_error("mutex hierarchy violated");
    }
  
    void update_hierarchy_value() {
        previous_hierarchy_value = this_thread_hierarchy_value;
        this_thread_hierarchy_value = hierarchy_value;
    }
  
public:
    explicit HierarchicalMutex(unsigned long value) : 
        hierarchy_value(value), previous_hierarchy_value(0) {}
  
    void lock() {
        check_for_hierarchy_violation();
        internal_mutex.lock();
        update_hierarchy_value();
    }
  
    void unlock() {
        if(this_thread_hierarchy_value != hierarchy_value)
            throw std::logic_error("mutex hierarchy violated");
        this_thread_hierarchy_value = previous_hierarchy_value;
        internal_mutex.unlock();
    }
  
    bool try_lock() {
        check_for_hierarchy_violation();
        if(!internal_mutex.try_lock()) return false;
        update_hierarchy_value();
        return true;
    }
};

// 初始化线程局部变量
thread_local unsigned long HierarchicalMutex::this_thread_hierarchy_value(ULONG_MAX);
```

---

#### 3.2.7 灵活的锁-std::unique_lock
1. **std::unique_lock特性**

- 延迟锁定 (`std::defer_lock`)
- 提前解锁 (`unlock()`)
- 锁所有权转移
- 基于`RAII`模式

2.  **使用示例**

```cpp
void swap(X& lhs, X& rhs) {
    if(&lhs == &rhs) return;
  
    // 延迟锁定
    std::unique_lock<std::mutex> lock_a(lhs.mtx, std::defer_lock);
    std::unique_lock<std::mutex> lock_b(rhs.mtx, std::defer_lock);
  
    // 同时锁定
    std::lock(lock_a, lock_b);
  
    swap(lhs.data, rhs.data);
}
```

3. **锁所有权转移**

```cpp
std::unique_lock<std::mutex> get_lock() {
    extern std::mutex some_mutex;
    std::unique_lock<std::mutex> lk(some_mutex);
    prepare_data();
    return lk; // 移动语义转移所有权
}

void process_data() {
    std::unique_lock<std::mutex> lk(get_lock()); // 接收锁所有权
    do_something(); // 在锁保护下操作
}
```

---

#### 3.2.8 锁粒度优化
1. **减少锁持有时间**

```cpp
void process_data() {
    Data data_to_process;
    {
        std::unique_lock<std::mutex> lk(mtx);
        data_to_process = get_next_chunk();
    } // 提前解锁（作用域结束）
  
    result_type result = time_consuming_process(data_to_process);
  
    {
        std::unique_lock<std::mutex> lk(mtx);
        write_result(result);
    }
}
```

2. **细粒度访问**

```cpp
class Y {
private:
    int detail;
    mutable std::mutex mtx;
  
    int get_detail() const {
        std::lock_guard<std::mutex> lk(mtx);
        return detail;
    }
  
public:
   /**
下述比较操作中，不需要像swap操作那样同时锁住两个互斥量来获取数据，可以每次锁住一个互斥量，并获取数据的拷贝，然后在进行比较的操作，以此来减少锁的访问粒度。

但是，在比较阶段前，获取数据后，可能会出现条件竞争，数据被其它线程所修改，导致比较的是已经过时的值。因此，锁的访问粒度控制要谨慎，不同场景下要找到合适的粒度级别，因为并不是所有对数据结构的访问都需要同一级的保护。
**/
    friend bool operator==(const Y& lhs, const Y& rhs) {
        if(&lhs == &rhs) return true;
        int lval = lhs.get_detail(); // 单独锁定lhs
        int rval = rhs.get_detail(); // 单独锁定rhs
        return lval == rval; //比较可能已过时的值
    }
};
```

> "共享数据是万恶之源，互斥量是必要的恶。" - C++并发编程箴言

------

### 3.3 保护共享数据的方式

互斥量（`std::mutex`）是通用的共享数据保护机制，但在特定场景下（如初始化、读多写少）会带来不必要的性能开销。

---

#### 3.3.1 保护共享数据的初始化过程
**问题场景**：共享资源构造开销大（如数据库连接），因此进行延迟初始化，即在每次使用前判断是否已经初始化。但在多线程场景，需确保线程安全且避免每次访问都加锁。

- **传统方案缺陷**：每次访问都加锁，性能低

  ```cpp
  std::mutex m;
  void foo() {
    std::lock_guard<std::mutex> lk(m);
    if (!resource) resource.reset(new Resource);
    resource->use();
  }
  ```

❌**错误方案**：双重检查锁定（Double-Checked Locking）

- 第一次读取 `resource` 未与写入操作同步（数据竞争）。
- 可能观察到未完全构造的对象（因指令重排序）。

```cpp
void unsafe_init() {
  if (!resource) {          // 未同步的读操作（竞争条件）
    std::lock_guard lk(m);
    if (!resource) {        // 二次检查
      resource.reset(new Resource); // 可能被其他线程看到部分构造的对象
    }
  }
  resource->use();          // 未定义行为
}
```
✅ **正确方案**：使用C++标准库提供的`std::once_flag` 与 `std::call_once`

- 保证初始化仅执行一次
- 初始化完成后无锁开销

```cpp
std::once_flag init_flag; // 1. 声明标志

void init_resource() {    // 2. 初始化逻辑
  resource.reset(new Resource);
}

void foo() {
  std::call_once(init_flag, init_resource); // 3. 线程安全初始化
  resource->use();
}
```
✅ 替代方案：静态局部变量（C++11起线程安全）

```cpp
Resource& get_resource() {
  static Resource instance; // 线程安全的初始化
  return instance;
}
```

---

#### 3.3.2 保护不常更新的数据结构
**问题场景**：

- 读多写少：如`DNS`缓存表，频繁读取但极少更新。
- 传统互斥量缺陷：读操作被序列化，无法并发。

✅ **解决方案**：读写锁（`std::shared_mutex`）

- 写操作：使用 `std::lock_guard` 或 `std::unique_lock`（独占锁）。
- 读操作：使用 `std::shared_lock`（共享锁，允许多线程并发读）。

**`DNS`缓存示例**：

```cpp
class DNSCache {
  std::map<std::string, DNSEntry> entries;
  mutable std::shared_mutex entry_mutex; // mutable允许const成员加锁

public:
  DNSEntry find_entry(const std::string& domain) const {
    std::shared_lock lk(entry_mutex); // 共享锁（多线程可并发）
    auto it = entries.find(domain);
    return (it != entries.end()) ? it->second : DNSEntry{};
  }

  void update_entry(const std::string& domain, const DNSEntry& entry) {
    std::lock_guard lk(entry_mutex); // 独占锁（写互斥）
    entries[domain] = entry;
  }
};
```

**不同锁类型的对比**：

| 操作         | 锁类型                          | 效果                   |
| ------------ | ------------------------------- | ---------------------- |
| 读           | `std::shared_lock`              | 多线程可并发读         |
| 写           | `std::lock_guard`/`unique_lock` | 独占访问，阻塞所有读写 |
| 已有读锁时写 | 尝试获取独占锁                  | 阻塞直到所有读锁释放   |
| 已有写锁时读 | 尝试获取共享锁                  | 阻塞直到写锁释放       |

---

#### 3.3.3 嵌套锁
**问题场景**：

- 同一线程需多次锁定同一互斥量（如递归函数或相互调用的成员函数）。
- `std::mutex` 重复加锁会导致未定义行为。

✅ **解决方案**：`std::recursive_mutex`

```cpp
class Database {
  std::recursive_mutex mtx;
  void backup() { 
    std::lock_guard lk(mtx); // 嵌套加锁安全
    // ... 备份操作
  }
public:
  void save() {
    std::lock_guard lk(mtx);
    backup(); // 调用私有函数（已持有锁）
  }
};
```
> **注意**：
>
> 1. 加锁次数必须与解锁次数匹配。
> 2. 嵌套锁通常暗示设计问题——优先重构代码避免嵌套锁！
>

---

## 4 同步操作

以下是对C++多线程同步操作中**4.1 等待事件或条件**小节的详细解读与内容笔记：

---

### **4.1 等待事件或条件**

**场景比喻**：线程等待事件（如火车到站）时，低效的轮询（不断检查标志位）会浪费资源，类似夜间不停醒来看站牌。

**轮询的缺点**：

1. **资源浪费**：线程持续占用CPU时间检查条件。
2. **阻塞其他线程**：互斥锁被长期占用，其他线程无法获取锁。
3. **难以确定休眠间隔**：`std::this_thread::sleep_for()`的休眠时间过长或过短均不理想。

**解决方案：条件变量**

- **机制**：允许线程在条件不满足时休眠，当条件满足时由其他线程主动唤醒。
- **C++标准库提供**：
  - `std::condition_variable`：仅与`std::mutex`配合使用（高效，首选）。
  - `std::condition_variable_any`：可与任意互斥量配合使用（更灵活，但有额外开销）。

---

#### **4.1.1 等待条件达成**
**生产者-消费者模型代码示例：**

```cpp
std::mutex mut;
std::queue<data_chunk> data_queue;
std::condition_variable data_cond;

// 生产者线程
void data_preparation_thread() {
  while (more_data_to_prepare()) {
    data_chunk data = prepare_data();
    {
      std::lock_guard<std::mutex> lk(mut); // 锁互斥量
      data_queue.push(data);               // 数据入队
    }
    data_cond.notify_one();                // 通知一个等待线程
  }
}

// 消费者线程
void data_processing_thread() {
  while (true) {
    std::unique_lock<std::mutex> lk(mut);  // 必须用 unique_lock
    data_cond.wait(lk, [&]{ return !data_queue.empty(); }); // 等待条件成立
    data_chunk data = data_queue.front();
    data_queue.pop();
    lk.unlock();  // 提前解锁，减少锁持有时间
    process(data);
    if (is_last_chunk(data)) break;
  }
}
```

1. **`wait()`的工作流程**：
   
   - 检查条件（Lambda函数）：若条件满足（队列非空），则继续执行。
   - 若条件不满足：
     - 解锁互斥量 → 让其他线程操作队列。
     - 线程休眠，等待`notify_one()`唤醒。
     - 唤醒后重新获取锁，再次检查条件（避免**伪唤醒**）。
   
2. **为什么用`std::unique_lock`？**
   
   - `wait()`内部需解锁和重新上锁，`std::lock_guard`无法实现此灵活性。
   
3. **条件检查的重要性**：
   - 必须用**谓词（如Lambda）** 检查真实条件（如`!data_queue.empty()`）。
   - 防止伪唤醒（Spurious Wakeup）：系统可能无故唤醒线程，需重新验证条件。

   > **伪唤醒的应对**：始终在`wait()`中使用循环或谓词重新验证条件，即使代码逻辑上看似无需循环。这是编写健壮多线程代码的核  心原则之一。
   
4. **通知机制**：
   - `notify_one()`：唤醒一个等待线程（适用于单消费者）。
   - `notify_all()`：唤醒所有等待线程（适用于多消费者或共享数据初始化）。

---

#### **4.1.2 构建线程安全队列**
**设计目标：**

- 合并易产生竞态条件的操作（如`front()` + `pop()` → `wait_and_pop(T& value)`）。
- 提供两种弹出方式：
  - `try_pop()`：立即返回（成功或失败）。
  - `wait_and_pop()`：阻塞直到有数据可用。

**接口设计：**

```cpp
template<typename T>
class threadsafe_queue
{
private:
  mutable std::mutex mut;  // 1 互斥量必须是可变的 
  std::queue<T> data_queue;
  std::condition_variable data_cond;
public:
  threadsafe_queue()
  {}
  threadsafe_queue(threadsafe_queue const& other)
  {
    std::lock_guard<std::mutex> lk(other.mut);
    data_queue=other.data_queue;
  }

  void push(T new_value) // 线程安全入队
  {
    std::lock_guard<std::mutex> lk(mut);
    data_queue.push(new_value);
    data_cond.notify_one();
  }

  void wait_and_pop(T& value) // 阻塞弹出（存到引用）
  {
    std::unique_lock<std::mutex> lk(mut);
    data_cond.wait(lk,[this]{return !data_queue.empty();});
    value=data_queue.front();
    data_queue.pop();
  }

  std::shared_ptr<T> wait_and_pop() // 阻塞弹出（返回指针）
  {
    std::unique_lock<std::mutex> lk(mut);
    data_cond.wait(lk,[this]{return !data_queue.empty();});
    std::shared_ptr<T> res(std::make_shared<T>(data_queue.front()));
    data_queue.pop();
    return res;
  }

  bool try_pop(T& value) // 非阻塞弹出（存到引用）
  {
    std::lock_guard<std::mutex> lk(mut);
    if(data_queue.empty())
      return false;
    value=data_queue.front();
    data_queue.pop();
    return true;
  }

  std::shared_ptr<T> try_pop() // 非阻塞弹出（返回指针）
  {
    std::lock_guard<std::mutex> lk(mut);
    if(data_queue.empty())
      return std::shared_ptr<T>();
    std::shared_ptr<T> res(std::make_shared<T>(data_queue.front()));
    data_queue.pop();
    return res;
  }

  bool empty() const // 检查队列空
  {
    std::lock_guard<std::mutex> lk(mut);
    return data_queue.empty();
  }
};
```

1. **`mutable`互斥量**：
   
   - 允许在`const`成员函数（如`empty()`）中锁定互斥量。
   ```cpp
   mutable std::mutex mut;  // 关键：支持const成员函数上锁
   ```
   
2. **条件变量等待**：
   
   - `wait_and_pop()`使用条件变量等待数据：
   ```cpp
   data_cond.wait(lk, [this]{ return !data_queue.empty(); });
   ```
   
3. **异常安全**：
   - 返回`std::shared_ptr<T>`避免拷贝抛出异常。

4. **禁用赋值操作**：
   - 防止浅拷贝导致竞态条件：
   ```cpp
   threadsafe_queue& operator=(const threadsafe_queue&) = delete;
   ```

------

### 4.2 使用`std::future`进行等待

**`std::future`**：表示异步操作的最终结果，类似于登机广播通知机制

**两种类型**：

- `std::future<>`：独占所有权（类似`std::unique_ptr`）
- `std::shared_future<>`：共享所有权（类似`std::shared_ptr`）

**关键特性**：
- 一次性使用：结果设置后不能重置
- 值/异常存储：可存储计算结果或执行期间抛出的异常
- 阻塞等待：`get()`方法阻塞直到结果就绪

---

#### 4.2.1 后台任务`std::async` 与`std::future`
**`std::async` 核心机制：**

- 功能：异步启动任务并返回`std::future`对象
- 传参方式：
  - 支持普通函数、成员函数、函数对象
  - 支持值传递、引用传递（`std::ref`）、移动语义
- 启动策略（`std::launch`）：
  - `async`：强制新线程执行
  - `deferred`：延迟执行（首次调用`get()`/`wait()`时执行）
  - `async|deferred`：默认策略（由实现决定）

```cpp
// 基本用法示例
std::future<int> result = std::async(calculate_value);
auto value = result.get(); // 阻塞等待结果

// 成员函数调用
X x;
auto f = std::async(&X::foo, &x, 42, "hello");

// 移动语义
auto f = std::async(Y(), 3.141); // 使用移动构造生成Y函数对象
```

---

#### 4.2.2`std::packaged_task<>` 与 `std::future`
**`std::packaged_task<>` 核心机制：**

- 作用：将任意可调用对象包装为异步任务
- 模板参数：函数签名（如`int(std::string&, double*)`）
- 关键操作：
  - `operator()`：执行任务并存储结果/异常
  - `get_future()`：获取关联的future对象

**线程间任务传递模式的应用场景：**

- GUI线程任务调度
- 线程池任务提交
- 生产者-消费者模式

```cpp
// 任务队列实现
std::deque<std::packaged_task<void()>> tasks;
std::mutex m;

void gui_thread() {
  while (!shutdown) {
    std::packaged_task<void()> task;
    {
      std::lock_guard lk(m);
      if (tasks.empty()) continue;
      task = std::move(tasks.front());
      tasks.pop_front();
    }
    task(); // 执行任务，结果存入future
  }
}

template<typename Func>
std::future<void> post_task(Func f) {
  std::packaged_task<void()> task(f);
  auto res = task.get_future();
  std::lock_guard lk(m);
  tasks.push_back(std::move(task));
  return res;
}
```
---

#### 4.2.3 使用`std::promise`
**作用**：显式设置值或异常，与future绑定

**关键方法**：

- `set_value()`：设置结果值
- `set_exception()`：设置异常
- `get_future()`：获取关联的future

**优势**：

- 解耦值产生者和消费者
- 支持非函数式异步操作
- 灵活处理多连接I/O

**网络连接处理示例：**

```cpp
void process_connections(connection_set& conns) {
  while (!done(conns)) {
    for (auto& conn : conns) {
      if (conn.has_incoming_data()) {
        auto data = conn.incoming();
        // 通过ID查找对应的promise
        auto& p = conn.get_promise(data.id); 
        p.set_value(data.payload); // 设置数据结果
      }
      if (conn.has_outgoing_data()) {
        auto data = conn.top_outgoing();
        conn.send(data.payload);
        data.promise.set_value(true); // 设置发送成功
      }
    }
  }
}
```
---

#### 4.2.4 异常处理机制
1. **自动捕获**（`std::async`/`packaged_task`）：将异常捕获并存储在返回的`std::future`对象中，之后调用`get()`会抛出该异常
   
   ```cpp
   auto f = std::async([]{
     throw std::runtime_error("error");
   });
   f.get(); // 抛出存储的异常
   ```
   
2. **手动设置**（`std::promise`）：为了捕获异常，使用异常填充`std::promise`
   
   ```cpp
   try {
     promise.set_value(calculate());
   } catch(...) {
     //获取当前异常std::current_exception()
     promise.set_exception(std::current_exception());
   }
   ```

**特殊错误状态， broken_promise：**当promise被销毁而未设置值时

```cpp
std::future<int> create_broken_promise() {
  std::promise<int> p;
  return p.get_future(); // promise销毁时future变为broken
}
auto f = create_broken_promise();
f.get(); // 抛出std::future_error(broken_promise)
```

---

#### 4.2.5 多线程等待（`std::shared_future`）
**`std::shared_future`核心特性：**

- 可复制性：多个实例可引用同一结果，可通过拷贝构造/赋值生成新实例
- 线程安全：不同线程通过各自副本访问无需同步
- 创建方式：
  ```cpp
  std::promise<int> p;
  
  // 方式1：显式移动
  std::future<int> f = p.get_future();
  std::shared_future<int> sf1 = std::move(f);
  
  // 方式2：隐式转换
  std::shared_future<int> sf2 = p.get_future().share();
  
  // 方式3：直接构造
  std::shared_future<int> sf3(p.get_future());
  
  //利用std::future移动构造生成的shared_future的会使得原本的std::future丧失所有权，不再joinable
  ```

- 应用场景：

```cpp
// 多个线程等待同一计算结果
std::shared_future<Results> global_result;

void thread1() {
  auto res = global_result.get();
  // 使用结果
}

void thread2() {
  auto res = global_result.get();
  // 使用结果
}

// 主线程
std::promise<Results> p;
global_result = p.get_future().share();
std::thread t1(thread1), t2(thread2);
p.set_value(calculate_results());
```

#### 4.2.6 各同步组件的区别

| **组件**               | **适用场景**       | **核心优势**           | **线程安全**               |
| ---------------------- | ------------------ | ---------------------- | -------------------------- |
| `std::async`           | 简单后台任务       | 自动管理线程和future   | 结果通过future安全访问     |
| `std::packaged_task<>` | 任务队列调度       | 灵活包装任意可调用对象 | 需同步任务队列访问         |
| `std::promise`         | 显式控制异步结果   | 直接设置值/异常        | 需同步结果设置操作         |
| `std::future`          | 单线程等待结果     | 轻量级结果句柄         | 多线程访问需额外同步       |
| `std::shared_future`   | 多线程等待同一结果 | 天然支持多消费者模型   | 各线程通过副本访问无需同步 |

------

### 4.3 限时等待

- **超时必要性**：避免无限期阻塞（如用户取消操作、系统资源回收）
- **两种超时机制**：
  - **时间段**（Duration）：相对时间（如等待`30ms`）
  - **时间点**（Time Point）：绝对时间（如`UTC`时间`2023-01-01 12:00:00`）
- **命名规则**：
  - 后缀`_for`：接受时间段参数（如`wait_for`）
  - 后缀`_until`：接受时间点参数（如`wait_until`）

---

#### 4.3.1 时钟（Clocks）
**时钟的四个关键属性**：

1. 当前时间：`static time_point now() noexcept`
2. 时间点类型：`typedef ... time_point`
3. 时钟节拍：`typedef ... period`（表示一个tick的周期）
4. 稳定性：`static constexpr bool is_steady`

**标准库提供的时钟：**

| **时钟类型**                         | **特性**                         | **稳定性** | **典型精度** |
| ------------------------------------ | -------------------------------- | ---------- | ------------ |
| `std::chrono::system_clock`          | 系统范围实时时钟（可调整）       | ❌ 不稳定   | `1-15ms`     |
| `std::chrono::steady_clock`          | 单调递增时钟（推荐用于超时计算） | ✅ 稳定     | `1ns-1ms`    |
| `std::chrono::high_resolution_clock` | 最高精度时钟                     | 依赖实现   | `<1μs`       |

---

#### 4.3.2 时间段（Durations）
```cpp
template<class Rep, class Period = std::ratio<1>>
class duration;

//std::chrono::duration<short, std::ratio<60, 1>> 用short类型存储分钟级别的数值，60秒=1分钟
//std::chrono::duration<double, std::ratio<1, 1000>> 用double类型存储毫秒级别的数值，1秒=1000毫秒
```
- **Rep**：数值类型（int, float等）
- **Period**：时间单位，表示每一个单元所用秒数（默认为秒：`std::ratio<1,1>`）

**预定义时间段类型（C++14起支持字面量）：**

```cpp
using namespace std::chrono_literals;

auto d1 = 42ns;    // 纳秒
auto d2 = 15.5us;  // 微秒（浮点数）
auto d3 = 100ms;   // 毫秒
auto d4 = 2s;      // 秒
auto d5 = 30min;   // 分钟
auto d6 = 6h;      // 小时
```

**时间段操作：**

```cpp
// 1. 构造与转换
std::chrono::milliseconds ms(54802);
auto sec = std::chrono::duration_cast<std::chrono::seconds>(ms); // 54s（截断）

// 2. 运算
auto total = 1h + 30min + 15s;  // 等价于5415s
auto half = total / 2;           // 2707.5s

// 3. 获取计数值
auto count = half.count(); // 2707（整数类型）或2707.5（浮点类型）
```

---

#### 4.3.3 时间点（Time Points）
```cpp
template<class Clock, class Duration = typename Clock::duration>
class time_point;
```

- **Clock：**使用的时钟类型，如`std::chrono::system_clock`
- **Duration：**表示时间单位，如特化的`std::chrono::duration<>`类型`std::chrono::minutes`

使用示例：

```cpp
auto now = std::chrono::system_clock::now(); // 获取当前时间点

// 1. 时间点运算
auto deadline = now + 500ms;   // 500ms后的时间点
auto diff = deadline - now;    // 时间段：500ms

// 2. 获取UNIX时间戳
auto timestamp = now.time_since_epoch();
auto sec = std::chrono::duration_cast<std::chrono::seconds>(timestamp);

// 3. 时间点转换（系统时钟→时间戳）
std::time_t t = std::chrono::system_clock::to_time_t(now);
std::cout << std::ctime(&t); // 输出可读时间

// 4. 计算耗时（秒为单位）
auto start = std::chrono::high_resolution_clock::now();
do_work();
auto end = std::chrono::high_resolution_clock::now();

auto duration = std::chrono::duration<double>(end - start);
std::cout << "Work took " << duration.count() << " seconds\n";
```

**等待条件变量满足条件：**

```cpp
std::condition_variable cv;
bool done;
std::mutex m;

bool wait_loop()
{
  auto const timeout= std::chrono::steady_clock::now()+
      std::chrono::milliseconds(500);
  std::unique_lock<std::mutex> lk(m);
  while(!done)
  {
    if(cv.wait_until(lk,timeout)==std::cv_status::timeout)
      break;
  }
  return done;
}
```
---

#### 4.3.4 支持超时的同步操作
| **同步原语**              | **超时函数**                          | **返回值/行为**                               |
| ------------------------- | ------------------------------------- | --------------------------------------------- |
| `std::this_thread`        | `sleep_for(duration)`                 | 休眠指定时长                                  |
|                           | `sleep_until(time_point)`             | 休眠到指定时间点                              |
| `std::condition_variable` | `wait_for(lock, duration)`            | 返回`cv_status::timeout`或`no_timeout`        |
|                           | `wait_until(lock, time_point)`        | 同上                                          |
|                           | `wait_for(lock, duration, predicate)` | 返回谓词结果（true/false）                    |
| `std::timed_mutex`        | `try_lock_for(duration)`              | 成功获取锁返回true，否则false                 |
|                           | `try_lock_until(time_point)`          | 同上                                          |
| `std::future`             | `wait_for(duration)`                  | 返回`future_status`（ready/timeout/deferred） |

---

### 4.4 简化代码

- **降低同步复杂度**：通过函数式编程和消息传递减少显式同步操作
- **提升抽象层次**：使用future、持续性等高级特性简化并发逻辑
- **避免共享状态**：采用参与者模式(Actor model)消除数据竞争

---

#### 4.4.1 函数化编程与future

**函数化编程**(functional programming)是一种编程方式，函数结果只依赖于传入函数的参数。使用相同的参数调用函数，不管多少次都会获得相同的结果。C++标准库中与数学相关的函数都有这个特性，例如：sin，cos和sqrt。纯粹的函数不会改变任何外部状态，并且这种特性限制了函数的返回值。

不修改共享数据，就不存在条件竞争，并且没有必要使用互斥量保护共享数据，所以函数式编程能够更容易的支持并发运算。

**快速排序--函数化编程(`FP`)版本：**

- **串行版**：
  - 分治策略：选取基准值→分区→递归排序
  - 大量使用`std::list::splice`进行链表操作

```cpp
template<typename T>
std::list<T> sequential_quick_sort(std::list<T> input)
{
  if(input.empty())
  {
    return input;
  }
  std::list<T> result;
  result.splice(result.begin(),input,input.begin());  // 1
  T const& pivot=*result.begin();  // 2

  auto divide_point=std::partition(input.begin(),input.end(),
             [&](T const& t){return t<pivot;});  // 3

  std::list<T> lower_part;
  lower_part.splice(lower_part.end(),input,input.begin(),
             divide_point);  // 4
  auto new_lower(
             sequential_quick_sort(std::move(lower_part)));  // 5
  auto new_higher(
             sequential_quick_sort(std::move(input)));  // 6

  result.splice(result.end(),new_higher);  // 7
  result.splice(result.begin(),new_lower);  // 8
  return result;
}
```

- **并行版**：

```cpp
std::future<std::list<T>> new_lower( 
    std::async(&parallel_quick_sort<T>, std::move(lower_part)));
auto new_higher(parallel_quick_sort(std::move(input)));
result.splice(result.end(),new_higher);
result.splice(result.begin(),new_lower.get());
```
- 关键改进：使用`std::async`异步处理左半部分
- 右半部分保持递归调用（利用当前线程）
- 通过`future::get()`同步结果（隐式等待）

> **潜在问题**：
>
> - 递归深度过大会导致线程数量过多
> - `std::async`可能转为同步执行（由实现决定）

比起使用`std::async()`，可以写一个`spawn_task()`函数对`std::packaged_task`和`std::thread`做一下包装。其本身并没有太多优势(事实上会造成大规模的超额任务)，但可为转型成一个更复杂的实现进行铺垫，比如使用线程池方式运行，允许更精细的任务调度。

```cpp
template<typename F,typename A>
std::future<std::result_of<F(A&&)>::type>
   spawn_task(F&& f,A&& a)
{
  typedef std::result_of<F(A&&)>::type result_type;
  std::packaged_task<result_type(A&&)>
       task(std::move(f)));
  std::future<result_type> res(task.get_future());
  std::thread t(std::move(task),std::move(a));
  t.detach();
  return res;
}
```
---

#### 4.4.2 消息传递与参与者模式
**参与者模式(Actor Model)：**

- 独立实体：每个参与者是独立运行的实体
- 无共享状态：通过消息队列通信
- 状态机驱动：行为取决于当前状态和消息

**ATM机示例：**

- 状态机实现：
  
  ```cpp
  void atm::waiting_for_card() {
      interface_hardware.send(display_enter_card());
      incoming.wait().handle<card_inserted>([&](auto&& msg) {
          account = msg.account;
          state = &atm::getting_pin;
      });
  }
  ```
  - 状态函数：`waiting_for_card`, `getting_pin`等
  - 消息处理：`handle<message_type>`过滤特定消息
  - 状态转换：修改成员函数指针`state`
  
- 消息队列机制：
  
  - `receiver`：阻塞等待消息
  - `sender`：非阻塞发送消息
  - 内部使用`std::mutex`和`std::condition_variable`
  
- 优势：
  - 避免锁和条件变量显式使用
  - 状态转换逻辑清晰
  - 天然支持并发（每个Actor可运行在独立线程）

---

#### 4.4.3 持续性并发（Future Continuations）
`std::experimental::future`：

```cpp
auto fut2 = fut.then([](auto f) { 
    return process(f.get()); 
});
```
- `then()`方法链式附加处理函数
- 自动传递结果/异常
- 返回新future持有最终结果

**实现与`std::async`等价的功能：**

```cpp
std::experimental::promise<decltype(func())> p;
std::thread t([p=std::move(p), f=std::forward<Func>(func)]() {
    try { p.set_value_at_thread_exit(f()); } 
    catch(...) { p.set_exception_at_thread_exit(...); }
});
```
- 手动管理线程和promise
- 保证线程退出前设置值

---

#### 4.4.4 持续性连接实践
**处理用户登录案例：**

- 异步方式：

```cpp
std::future<void> process_login(
  std::string const& username, std::string const& password)
{
  return std::async(std::launch::async,[=](){
    try{
      user_id consst id = backend.authenticate_user(username, password);
      user_data const info_to_display = 
        backend.request_current_info(id);
      update_display(info_to_display);
    } catch(std::exception& e){
      display_error(e);
    }      
  });
}
```

- 持续性方式：

```cpp
std::experimental::future<void> process_login(
  std::string const& username, std::string const& password)
{
  return spawn_async([=](){
    return backend.authenticate_user(username, password);  
  }).then([](std::experimental::future<user_id> id){
    return backend.request_current_info(id.get());
  }).then([](std::experimental::future<user_data> info_to_display){
    try{
      update_display(info_to_display.get());
    } catch(std::exception& e){
      display_error(e);
    }
  });
}
```
- 自动展开(future-unwrapping)：返回`future<T>`的延续自动展开为`T`，避免`future<future<T>>`嵌套问题

- `shared_future`支持：允许多个`shared_future`类型持续性附加，延续函数参数为`shared_future`（非普通future）

```cpp
auto shared_fut = fut.share();
auto fut2 = shared_fut.then([](auto sf) { 
    use(sf.get()); 
});
```

---

#### 4.4.5 等待多个future
**使用` std::experimental::when_all`从多个future中收集结果：**

```cpp
std::experimental::future<FinalResult> process_data(...) {
    // 启动多个异步任务
    std::vector<std::experimental::future<ChunkResult>> results;
    ...
    // 等待所有future就绪
    return std::experimental::when_all(results.begin(), results.end())
        .then([](auto ready_results) {
            auto all = ready_results.get();
            std::vector<ChunkResult> v;
            for (auto& f : all) v.push_back(f.get());
            return gather_results(v);
        });
}
```
- **功能**：等待所有future就绪
- **优势**：避免轮询，可以使用`.then()`高效组合结果

**使用` std::experimental::when_any `处理第一个被找到的future：**

```cpp
std::experimental::future<FinalResult> find_and_process_value(...) {
    // 启动多个搜索任务
    return std::experimental::when_any(results.begin(), results.end())
        .then([done_flag, final_result](auto results_param) {
            auto results = results_param.get();
            //处理首个完成的任务
            if (auto val = results.futures[results.index].get()) 
                final_result->set_value(process(*val));
            else {
                // 移除已完成任务，递归等待剩余
                results.futures.erase(...);
                if (!results.futures.empty()) 
                    when_any(results.futures).then(std::move(*this));
                else 
                    final_result->set_exception(...);
            }
        });
}
```
- **返回结构**：`when_any_result`
  - `futures`：原始future集合
  - `index`：就绪future的索引
- **应用场景**：并行搜索首个有效结果

---

#### 4.4.6 锁存器(Latch)与栅栏(Barrier)
**锁存器与栅栏同步机制对比：**

| **机制**      | **复用性** | **计数器** | **阻塞方式**     |
| ------------- | ---------- | ---------- | ---------------- |
| 锁存器(latch) | 一次性     | 递减至0    | 所有线程等待就绪 |
| 栅栏(barrier) | 可复用     | 周期重置   | 组内线程相互等待 |
| future        | 一次性     | 无         | 等待特定结果     |

1. `std::experimental::latch`：基础的锁存器类型

- `latch(size_t)`：初始化计数器
- `count_down()`：非阻塞递减
- `wait()`：阻塞至计数器归零
- `count_down_and_wait()`：递减并等待归零

**使用` std::experimental::latch`等待所有事件：**

```cpp
void foo(){
  unsigned const thread_count=...;
  latch done(thread_count); // 1
  my_data data[thread_count];
  std::vector<std::future<void> > threads;
  for(unsigned i=0;i<thread_count;++i)
    threads.push_back(std::async(std::launch::async,[&,i]{ // 2
      data[i]=make_data(i);
      done.count_down(); // 3
      do_more_stuff(); // 4
    }));
  done.wait(); // 5
  process_data(data,thread_count); 
}
```
- **工作流程**：
  1. 初始化锁存器（计数=线程数）①
  2. 线程完成任务后递减计数器③
  3. 主线程等待计数器归零⑤

`process_data`中对`data`的访问是安全的⑥，即便这个值是其他线程上的任务存储的，因为锁存器是一个同步对象，所以线程调用`cound_down`改变计数器的行为是可见的，从而保证对`wait`的调用和返回在同一个锁存器上为可见。

---

2. `std::experimental::barrier`：简单的栅栏

- 固定线程组内的可复用同步
- 周期制：每轮同步后自动重置
- `arrive_and_wait()`：到达并等待组内其他线程

**数据分块处理：**

```cpp
void process_data(data_source &source, data_sink &sink) {
  ....
  for (unsigned i = 0; i < num_threads; ++i) {
    threads[i] = joining_thread([&, i] {
      while (!source.done()) { // 6
        if (!i) { // 处理分块数据
          data_block current_block =
            source.get_next_data_block();
            chunks = divide_into_chunks(
              current_block, num_threads);
        }
        sync.arrive_and_wait(); // ② 等待数据划分
        result.set_chunk(i, num_threads, process(chunks[i])); // 并行计算
        sync.arrive_and_wait(); // ④ 等待结果汇总
        if (!i) { //输出数据
          sink.write_data(std::move(result));
        }
      }
    });
  }
}
```
- **同步点**：
  1. 所有线程等待数据划分完成②后，才开始进行后续计算
  2. 等待所有线程结果计算完成④后，才输出数据

---

3. `std::experimental::flex_barrier`：更灵活和更友好的`std::experimental::barrier`

- **初始化时设置阶段函数**：该函数会在所有线程抵达栅栏处的时候，运行在0号线程上
  
  ```cpp
  flex_barrier sync(num_threads, [&] {
      sink.write_data(result); // 串行写入
      return -1; // 保持线程数不变
  });
  ```
- **动态调整线程数**：完成函数可返回下一周期使用的线程数
- **自动执行**：所有线程到达后由其中一个线程执行

**数据分块优化实现：**

```cpp
void process_data(data_source &source, data_sink &sink) {  
  ...
  split_source(); //准备第一阶段的数据，并发运行前调用

  std::experimental::flex_barrier sync(num_threads, [&] { // 设置阶段函数
    sink.write_data(std::move(result)); //写入当前阶段的结果
    split_source(); // 准备下一阶段数据
    return -1; // 设置下一阶段线程数量
  });

  for (unsigned i = 0; i < num_threads; ++i) {
    threads[i] = joining_thread([&, i] {
      while (!source.done()) { // 6
        result.set_chunk(i, num_threads, process(chunks[i]));
        sync.arrive_and_wait(); // 7
      }
    });
  }
}
```
**优势**：

- 封装串行操作到阶段函数中，每个同步周期进行调用（写结果+数据分块）
- 简化线程函数，只包含了并行部分的代码，使用一个同步点即可

---


