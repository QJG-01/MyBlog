---
title: C++多线程与并发（4/5）并发设计与高级线程管理
published: 2026-03-16T22:53:00+08:00
tags:
  - C++
  - 并发设计
  - 线程池
  - future
  - async
category: C++并发
---

## 8 并发设计

### **8.1 线程间划分工作**

对于单线程场景，它通常能独自完成所有任务，但效率低且需频繁切换任务。而对于多线程场景，每条线程可专注于自己擅长的子任务，提高效率，同时也会遇到线程空闲的问题。

在并发设计时，要决定启动多少条线程，以及每条线程承担哪类职责。不同任务比例下，最优的线程数和类型也会不同，多线程虽然能并行推进不同子任务，但线程越多，调度、同步、上下文切换的成本也越高，因此需要根据实际负载平衡“并发加速”与“并发开销”，合理的任务划分与负载调度，能让各线程尽量保持“忙碌”而不浪费资源。

---

#### **8.1.1 对数据进行预处理划分**

以`std::for_each`为例，该算法会对数据集中每个元素执行同一个操作，当想要并行化该算法，可为数据集中每个元素分配一个线程。如何划分才能获得最佳的性能，很大程度上取决于数据结构实现的细节。

这里对数据进行划分的方法如下：

> 图示占位：8-1（原始本地图片未找到）

- **划分方式**：对数据进行预处理划分，将数据连续分块，每块分配一个线程。

  - 主线程分割任务，工作线程独立执行，结果返回主线程合并

  - 具有**局限性**，仅适用于数据可预先明确划分的场景

---

#### **8.1.2 递归划分**
上述的预处理划分方式对于`std::for_each`，`std::accumulate`十分适用，但对于如std::sort时就不再合适了，因为它不再能对任务进行整齐的预处理划分，因为只有对数据进行排序处理后，才能进行明确的划分。

对于这种划分方式，递归划分就特别适用：

> 图示占位：8-2（原始本地图片未找到）

**划分方式**：递归生成独立子任务，每级递归可并发执行。

这种划分方式存在一个明显的问题，就是大数据集递归产生过多线程，导致资源耗尽。

- **改进方案**：
  1. 限制最大线程数（根据 `std::thread::hardware_concurrency()`）。
  2. 用线程安全栈管理待排序数据块：
     - 空闲线程从栈中获取数据块处理。
     - 通过 `std::promise`/`std::future` 传递结果。

**使用栈的并行快速排序算法——等待数据块排序：**

```cpp
template<typename T>
struct sorter  // 1
{
  struct chunk_to_sort
  {
    std::list<T> data;
    std::promise<std::list<T> > promise;
  };

  thread_safe_stack<chunk_to_sort> chunks;  // 2
  std::vector<std::thread> threads;  // 3
  unsigned const max_thread_count;
  std::atomic<bool> end_of_data;

  sorter():
    max_thread_count(std::thread::hardware_concurrency()-1),
    end_of_data(false)
  {}

  ~sorter()  // 4
  {
    end_of_data=true;  // 5

    for(unsigned i=0;i<threads.size();++i)
    {
      threads[i].join();  // 6
    }
  }

  void try_sort_chunk()
  {
    boost::shared_ptr<chunk_to_sort > chunk=chunks.pop();  // 7
    if(chunk)
    {
      sort_chunk(chunk);  // 8
    }
  }

  std::list<T> do_sort(std::list<T>& chunk_data)  // 9
  {
    if(chunk_data.empty())
    {
      return chunk_data;
    }

    std::list<T> result;
    result.splice(result.begin(),chunk_data,chunk_data.begin());
    T const& partition_val=*result.begin();

    typename std::list<T>::iterator divide_point=  // 10
       std::partition(chunk_data.begin(),chunk_data.end(),
        [&](T const& val){return val<partition_val;});

    chunk_to_sort new_lower_chunk;
    new_lower_chunk.data.splice(new_lower_chunk.data.end(),
       chunk_data,chunk_data.begin(),
       divide_point);

    std::future<std::list<T> > new_lower=
      new_lower_chunk.promise.get_future();
    chunks.push(std::move(new_lower_chunk));  // 11
    if(threads.size()<max_thread_count)  // 12
    {
      threads.push_back(std::thread(&sorter<T>::sort_thread,this));
    }

    std::list<T> new_higher(do_sort(chunk_data));

    result.splice(result.end(),new_higher);
    while(new_lower.wait_for(std::chrono::seconds(0)) !=
       std::future_status::ready)  // 13
    {
      try_sort_chunk();  // 14
    }

    result.splice(result.begin(),new_lower.get());
    return result;
  }

  void sort_chunk(boost::shared_ptr<chunk_to_sort> const& chunk)
  {
    chunk->promise.set_value(do_sort(chunk->data));  // 15
  }

  void sort_thread()
  {
    while(!end_of_data)  // 16
    {
      try_sort_chunk();  // 17
      std::this_thread::yield();  // 18
    }
  }
};

template<typename T>
std::list<T> parallel_quick_sort(std::list<T> input)  // 19
{
  if(input.empty())
  {
    return input;
  }
  sorter<T> s;

  return s.do_sort(input);  // 20
}
```

- `chunk_to_sort` 结构存储数据块和结果承诺（`promise`）。
- `thread_safe_stack` 管理待处理数据块（`chunks`）。
- 动态线程池：当线程数未达上限且有新任务时创建线程（`sort_thread`）。
- 析构函数设置 `end_of_data` 标志，安全终止所有线程。

**潜在问题**

- 线程管理和通信增加复杂度。
- 共享栈的竞争可能降低性能。

---

**8.1.3 通过任务类型划分**

**分离关注点**

- **核心思想**：线程按任务类型分工（如水管工 vs 电工），而非数据划分。
- **优势**：
  - 简化线程逻辑（各线程专注自身职责）。
  - 避免单线程中任务切换的复杂状态管理。
  - 提升响应性（如用户界面线程及时处理事件）。
- **风险**：
  - 线程间过度交互导致错误或等待。
  - 解决方案：合并频繁交互的线程，或提取共享数据源至单线程。

**流水线（Pipeline）模型**

- **适用场景**：对数据序列执行相同操作链，且数据长度未知（如网络流或文件扫描）。
- **机制**：
  - 每个线程负责操作链的一个阶段。
  - 数据项经队列传递至下一阶段。
- **性能优势**：
  - 均匀处理节奏（如视频解码需稳定帧率）。
  - 相比批处理方式可能因末段等待降低效率，流水线提供更平滑的输出流。

---

以下是对8.2节"并发代码的性能"的详细解析和整理笔记，严格基于您提供的文本内容：

---

### 8.2 并发代码的性能

多处理系统中使用并发来提高代码的效率时，需要了解影响并发的效率的因素。即使使用多线程对关注点进行分离，还需要确定是否会对性能造成负面影响。

性能受多因素影响，只对线程处理的数据做一些简单的改动都可能产生显著差异。

---

#### 8.2.1 处理器数量（硬件差异的影响）
1. **平台差异问题**：
   - 开发环境（如双核/四核系统）与目标环境（单处理器多核/多处理器单核等）差异导致性能行为不同
   - 需在不同平台测试验证性能

2. **线程-处理器匹配**：
   - 线程数 < 处理器数：部分处理器闲置
   - 线程数 > 处理器数（无阻塞）：引发**超额申请(oversubscription)**，处理器时间浪费在线程切换
   - 举例来说，单核16芯/四核双芯/十六核单芯均支持16线程并发

3. **线程数量控制**：
   - 使用`std::thread::hardware_concurrency()`获取硬件支持的并发线程数，但其未考虑其他应用已占用的线程数量
   - 替代方案：
     - `std::async()`：标准库自动管理线程分配
     - 线程池：手动控制线程数量
   - 系统级限制：依赖平台特定机制（如限制应用使用的核心数）
   
4. **算法设计影响**：
   - 理想算法取决于问题规模与处理单元比例
   - 大规模并行系统需更多并发操作加速执行

---

#### 8.2.2 数据争用与乒乓缓存
1. **基础机制**：
   
   - 读取：多处理器读取同一数据无冲突（数据拷贝至各自缓存）
   - 修改：更新需同步所有缓存。原缓存失效，需等待硬件内存更新缓存中的数据，导致处理器等待（根据CPU指令，这是一个特别特别慢的操作）
   
2. **原子操作示例**：
   
   ```c++
   std::atomic<unsigned long> counter(0);
   void processing_loop() {
     while(counter.fetch_add(1, std::memory_order_relaxed) < 100000000) {
       do_something();
     }
   }
   ```
   - **高竞争(high contention)**：多个线程频繁地同时访问并争夺同一共享资源`counter`（一个准备更新的处理器等待另一个更新中的处理器更新完成，并且完成更新传递时才能执行更新）
   - **乒乓缓存(`cache ping-pong`)**：缓存行数据在处理器间反复转移，严重降低性能（当处理器因为等待缓存转移而停止运行时，这个处理器就不能做任何事情）
   
     > 为什么会转移：现代多核处理器为了保证各核本地缓存（`L1/L2`）中的数据一致性，会运行一种 **缓存一致性协议**。
     >
     > 协议要求：
     >
     > - 当一个核要写入（modify）某个内存地址所在的缓存行时，必须先让其他核中该缓存行失效（invalidate），才能获得对它的独占权限（Modified／Exclusive）。
     > - 失效之后，写操作会把新的缓存行状态带回到本地，然后写入。
     > - 如果另一个核马上又要读写同一条缓存行，就会重复上面的过程——缓存行在各核之间来回迁移，就像乒乓球被不断击回去击回来一样。
   
3. **互斥锁竞争**：
   
   ```c++
   std::mutex m;
   my_data data;
   void processing_loop_with_mutex() {
     while(true) {
       std::lock_guard<std::mutex> lk(m);
       if(done_processing(data)) break;
     }
   }
   ```
   - 锁获取/释放也会引发乒乓缓存的问题。为了锁住互斥量，另一个线程必须将数据进行转移，并且对数据进行修改。对互斥量进行解锁后，互斥数据将会传递到下一个需要互斥量的线程上。转移耗费的时间，就是第二个线程等待第一个线程释放互斥量的时间。
   - 用互斥量阻塞时，性能瓶颈主要来自操作系统层面的挂起/唤醒和上下文切换。
   - "单写多读"锁的局限性：读者线程仍需修改互斥量（更新锁状态），多线程读时也会引发乒乓缓存，降低读取线程的性能收益。
   
4. **如何避免乒乓缓存**：

   - 减少多线程对同一内存位置的竞争

---

#### 8.2.3 伪共享
缓存行与伪共享问题

1. **缓存行(cache line)**：处理器缓存通常不会用来处理单个存储点，而是会用来处理称为缓存行的内存块
   - 处理器缓存最小单位（通常32/64字节）
   - 内存访问时会以缓存行为单位
2. **伪共享(false sharing)**：
   - 当无关数据位于同一缓存行，且不同线程访问同一缓存行的不同数据项，就会引发伪共享问题
   - 举例：多线程访问同一`int`数组不同元素，引发乒乓缓存
     - 线程A修改元素0 → 缓存行所有权转移
     - 线程B访问元素1 → 触发缓存同步，重新获取缓存行所有权
3. **规避方法**：
   - 数据布局优化：
     - 同一线程访问数据置于相邻位置（同缓存行）
     - 独立线程访问数据分散至不同缓存行
   - C++17支持：`std::hardware_destructive_interference_size`（定义于`<new>`），指定避免伪共享的最小间隔

---

#### 8.2.4 让数据紧凑
1. **数据传播问题**：
   - 数据分散在不同缓存行 → 增加内存访问延迟
   - 缓存行含无关数据 → 浪费缓存空间，增加缓存缺失
2. **任务切换影响**：
   - 线程数 > 核心数时，操作系统会通过时间片轮询和上下文切换，让每个核心的多个线程并发处理
   - 当数据紧凑（同缓存行）时，减少线程切换时的缓存加载。数据分散会增加加载开销
3. **C++17优化支持**：
   - `std::hardware_constructive_interference_size`（定义于`<new>`）
   - 控制数据大小/对齐以适配缓存行

---

#### 8.2.5 超额申请和频繁的任务切换
1. **超额申请根源**：
   - 线程数 > 处理器数（非大规模并行硬件）
2. **合理场景**：
   - 线程因I/O/锁等待时可利用空闲处理器执行额外的线程任务，提高处理器利用率

3. **负面影响**：
   - 过多就绪线程 → 操作系统频繁**任务切换**（上下文切换带来开销）
   - 切换开销+缓存行问题（不同线程使用不同缓存行中的数据）导致性能下降
4. **解决方案**：
   - 数据划分时限制工作线程数
   - 避免生成超过处理器数的线程

其他因素也会影响多线程代码的性能，即使CPU类型和时钟周期相同，乒乓缓存的开销也可以让双核处理器性能不如两个单核处理器（双核之间触发乒乓缓存）

---

以下是对8.3节"为多线程性能设计数据结构"的详细解析笔记，严格基于原文内容：

---

### 8.3 为多线程性能设计数据结构

设计数据结构时的关键考虑因素：
1. **竞争(contention)**：多线程访问共享资源的冲突
2. **伪共享(false sharing)**：无关数据位于同一缓存行引发的无效同步
3. **邻近数据(data proximity)**：数据布局对缓存效率的影响

---

#### 8.3.1 划分数组元素
以矩阵乘法为案例，对多线程下数据的划分方式进行研究

1. **问题背景**：
   - 两个大矩阵相乘（数千行/列）
   - 结果矩阵每个元素 = 矩阵A行元素 × 矩阵B列元素之和（图8.3）
   - 矩阵存储方式：行优先连续数组（第N行元素紧接第N-1行）

> 图示占位：image-20250805115102668（原始本地图片未找到）

2. **线程工作划分方案对比**：
   - **方案1：按列划分**（每个线程处理若干列）
     - 优点：写入结果矩阵时，各线程只改其负责的列——而矩阵在内存中是**行优先**布局，这意味着相邻两个线程写的是相距 “行 长度” 的元素，通常会落在不同的缓存行上，几乎不会互相干扰（伪共享大大降低）。
     - 缺点：读第一个矩阵时，线程要按行连续扫描所有列，第二个矩阵则按列访问，会导致对第二个矩阵的读不连贯，可能有更多的缓存未命中。
   - **方案2：按行划分**（每个线程处理若干行）
     - 优点：读第一个矩阵（行主序）和写结果矩阵都能做到连续访问，就地读取／写入内存，缓存命中率高。
     - 缺点：要读取第二个矩阵所有的列数据，且是跨“行长度”跳跃地访问，同样会引起较多的缓存失效。
   - **方案3：分块划分**（将矩阵分为子块）
     - 优势：减少数据读取量（仅需相关行列）
     - 方案比较：100×100块 vs 10行 两种方案，处理1,000行和1,000列的两个矩阵相乘
       - 10行方案：需访问101万元素 （第一个矩阵的1000个数据 + 第二个矩阵全部数据）
       - 分块方案：仅需20万元素
     - 注意事项：
       - 块大小需动态调整（基于矩阵尺寸和处理器数）
       - 需实际测量目标架构性能
3. **通用设计原则**：
   - 优先选择连续内存访问模式（减少缓存刷新）
   - 通过数据布局最小化伪共享概率
   - 调整划分粒度平衡工作负载与数据局部性

---

#### 8.3.2 其他数据结构中的访问模式

1. **通用优化策略**：
   
   - **数据聚集**：使同一线程访问的数据物理相邻
   - **数据最小化**：减少线程所需数据量
   - **存储隔离**：隔离不同线程访问的数据以避免伪共享
   
2. **树形结构的划分**：
   
   - 动态节点分配导致内存分散，同一线程读取不同节点时缓存命中率低
   - 节点仅存储指针，实际数据会单独从主存加载，能有效避免伪共享
   
3. **互斥量保护数据的陷阱**：
   
   - **理想情况**：互斥量与保护数据相邻 → 减少缓存加载
   - **实际风险**：
     - 互斥量尝试`lock`时触发原子操作（读-改-写），引发各线程的缓存行竞争
     - 另一个线程竞争互斥量时（尝试`lock`），原本持有锁的线程的缓存行失效，读取保护数据时需要重新加载缓存行，导致性能下降
   
   > 任何想 `lock()` 的尝试都要先做一次原子 `RMW`，去测试并设置 `mutex` 的状态。这个 `RMW` 本身就会引发缓存行无效，不管后面是否真的获得了锁。
   
4. **伪共享检测技术**：
   
   - **填充测试法**：
     
     ```c++
     // 测试互斥量竞争
     struct protected_data {
       std::mutex m;
       char padding[65536];  // 超过典型缓存行尺寸
       my_data data_to_protect;
     };
     
     // 测试数组伪共享
     struct my_data {
       data_item1 d1;
       data_item2 d2;
       char padding[65536];
     };
     my_data some_array[256];
     ```
     
   - 性能提升表明存在伪共享问题

---

好的，我会将这部分内容整理成适合学习使用的笔记，按章节进行总结与解释，帮助你更好地理解 C++ 并发设计中的关键注意事项。
 整理完成后我会第一时间通知你。

### 8.4 并发代码设计注意事项

#### 8.4.1 并行算法中的异常安全

并发算法中必须格外注意异常安全问题。不同于串行代码中允许异常向上传播，在多线程情况下未捕获的异常会调用 `std::terminate` 导致程序终止。如果在线程创建时抛出异常，或者工作线程在执行累加时抛出异常，都无法被正常捕获，将直接终止程序。因此需要对这些异常进行转移和统一处理。

- **解决方案**：使用 `std::packaged_task` 和 `std::future` 来包装工作线程。每个线程执行打包任务 (`std::packaged_task`) 返回结果，并将异常保存在对应的 `std::future` 对象中，主线程通过 `future.get()` 获取结果，同时若有异常会在此处重新抛出。这样可以让所有异常在主线程中处理，而不是在子线程中导致终止。
- **避免线程泄漏**：当一个线程汇入主线程时抛出异常，会导致未汇入的线程产生泄露。为了避免线程泄漏，需确保每个线程最终被 `join`。可以使用 `RAII` 辅助类，在其析构函数中遍历线程列表，对可 join 的线程执行 `join()`。这样不论正常执行还是发生异常，线程都能被正确回收。

```cpp
//RAII辅助类
class join_threads
{
  std::vector<std::thread>& threads;
public:
  explicit join_threads(std::vector<std::thread>& threads_):
    threads(threads_)
  {}
  ~join_threads()
  {
    for(unsigned long i=0;i<threads.size();++i)
    {
      if(threads[i].joinable())
        threads[i].join();
    }
  }
};

//异常安全版`std::accumulate`
template<typename Iterator,typename T>
T parallel_accumulate(Iterator first,Iterator last,T init)
{
  unsigned long const length=std::distance(first,last);

  if(!length)
    return init;

  unsigned long const min_per_thread=25;
  unsigned long const max_threads=
    (length+min_per_thread-1)/min_per_thread;

  unsigned long const hardware_threads=
    std::thread::hardware_concurrency();

  unsigned long const num_threads=
    std::min(hardware_threads!=0?hardware_threads:2,max_threads);

  unsigned long const block_size=length/num_threads;

  std::vector<std::future<T> > futures(num_threads-1);
  std::vector<std::thread> threads(num_threads-1);
  join_threads joiner(threads);  // 1

  Iterator block_start=first;
  for(unsigned long i=0;i<(num_threads-1);++i)
  {
    Iterator block_end=block_start;
    std::advance(block_end,block_size);
    std::packaged_task<T(Iterator,Iterator)> task(
      accumulate_block<Iterator,T>());
    futures[i]=task.get_future();
    threads[i]=std::thread(std::move(task),block_start,block_end);
    block_start=block_end;
  }
  T last_result=accumulate_block()(block_start,last);
  T result=init;
  for(unsigned long i=0;i<(num_threads-1);++i)
  {
    result+=futures[i].get();  // 2
  }
  result += last_result;
  return result;
}
```

- **`std::async` 方案**：使用 `std::async` 可进一步简化实现。递归划分任务并在子任务上调用 `std::async`，标准库会自动管理线程资源。`std::future` 的析构会阻塞等待关联线程结束，避免悬空线程问题；在主线程调用 `get()` 时也能捕获并重新抛出子线程中的异常。这一方法不仅代码更简洁，也天然保证了异常安全。

```cpp
// 异常安全并行版`std::accumulate`——使用`std::async()`
template<typename Iterator,typename T>
T parallel_accumulate(Iterator first,Iterator last,T init)
{
  unsigned long const length=std::distance(first,last);  // 1
  unsigned long const max_chunk_size=25;
  if(length<=max_chunk_size)
  {
    return std::accumulate(first,last,init);  // 2
  }
  else
  {
    Iterator mid_point=first;
    std::advance(mid_point,length/2);  // 3
    std::future<T> first_half_result=
      std::async(parallel_accumulate<Iterator,T>,  // 4
        first,mid_point,init);
    T second_half_result=parallel_accumulate(mid_point,last,T());  // 5
    return first_half_result.get()+second_half_result;  // 6
  }
}
```

#### 8.4.2 可扩展性

并发程序的**可扩展性**衡量其在多核系统上加速的能力。完全单线程的程序即使增加大量处理器也无法提升性能；相反，像分布式项目可以充分利用成千上万台机器的计算资源。为了分析并行加速效果，通常将程序分为“串行部分”和“并行部分”。并行部分可以在多个处理器上同时执行，而串行部分仍只能由一个线程完成。

- **提高可扩展性**：要提升并行程序性能，应最大化并行化代码、最小化串行部分。这包括减少线程之间的等待时间、将更多计算转移到并行执行的部分，以及设计恰当的任务划分策略。通过减小串行片段或提高并行部分在总体计算中的比重，可以显著提高多核系统上的加速比。
- **隐藏等待**：实际应用中，线程往往因为等待（如 I/O、锁竞争等）而闲置。如果存在其他任务可执行，则可以“隐藏”这种等待：当一个线程阻塞时，操作系统可以切换到其他线程继续执行，充分利用 CPU 空闲时间。此策略在下文“隐藏延迟”部分会详细讨论。

#### 8.4.3 使用多线程隐藏延迟

线程在执行过程中经常会因**I/O 操作**或**互斥等待**而被阻塞。这时，CPU 可以切换去执行其他线程，从而“隐藏”延迟。

- **生产者-消费者示例**：前端线程检查文件系统，将文件路径放入队列；后端扫描线程不断从队列获取文件加载、执行扫描。在单个扫描线程等待 I/O 的时刻，另一个扫描线程可以同时工作，从而提高整体吞吐率。
- **线程数量与开销**：虽然更多线程有助于隐藏延迟，但过多线程会带来上下文切换开销，反而降低性能。因此需要根据任务的特性和等待比例确定合适的线程数，避免盲目增多线程。
- **替代策略**：若不方便增加线程数，也可采用异步 I/O 等技术，让线程在后台等待时继续执行其他操作。另外，当一个线程在等待其他线程完成任务时，若该任务尚未被执行，它可以自己执行该任务，而不是空等。通过这些手段，可以进一步缩短等待时间带来的瓶颈。

#### 8.4.4 使用并发提高响应能力

对于**事件驱动的 GUI 应用**，及时响应用户操作至关重要。一般单线程程序会在执行长期任务时阻塞事件循环，使界面无法及时更新和响应。为此可采用并发设计：保留一个专门的 GUI 线程处理事件，另起一个或多个线程执行耗时任务。这样，GUI 线程只负责调用 `get_event()` 和 `process(event)` 等简单操作，耗时的计算不会阻塞界面刷新。

- **事件循环模型**：典型的做法是让 GUI 线程运行一个无限循环，不断获取并处理事件（如键盘、鼠标事件）。长期任务（如数据处理、文件扫描等）则交给后台线程执行。
- **线程通信**：GUI 线程和任务线程通过**线程安全的机制**进行通信。例如可以用 `std::atomic<bool> ` 标志控制任务线程结束，GUI 线程根据用户输入设置该标志并 `join` 任务线程。当任务完成或取消后，任务线程可以通过通知让 GUI 线程执行后续动作（如显示结果、更新界面）。
- **提高响应**：通过并发分离关注点，GUI 界面能够在任何时候及时响应用户操作，而不会被后台计算所拖慢。

------

明白了，我将会对第8.5节的每个子节进行结构化整理，包括核心概念、技术重点和简化代码说明，并整合为一整份连贯的学习笔记文档。
 完成后会及时通知你。

### 8.5 在实践中设计并发代码

#### 8.5.1 并行版`std::for_each`

- **任务划分**：将输入区间 `[first, last)` 按块划分，每块分配给一个线程独立处理。首先计算总长度 `length`，然后确定线程数（通常使用 `std::thread::hardware_concurrency()` 或至少2），再根据线程数计算每块大小 `block_size`。
- **线程与任务**：对除最后一个块外的每个块，创建一个线程并在其中执行 `std::for_each(block_start, block_end, f)`。主线程负责处理最后一个块。这种方式避免了伪共享，并能并行执行各块的操作。
- **结果与异常**：由于每个线程不需要返回值，使用 `std::packaged_task<void()>` 将任务封装，并保存对应的 `std::future<void>`。在所有线程启动后，主线程对最后一块调用 `std::for_each`，然后通过 `future.get()` 逐个获取各线程的结果，以便捕获并传播工作线程中的异常。

```cpp
// 伪代码：并行 for_each 基本流程
unsigned long length = std::distance(first, last);
if (length == 0) return;
unsigned long num_threads = ...; // 根据std::thread::hardware_concurrency()计算
unsigned long block_size = length / num_threads;
Iterator block_start = first;
std::vector<std::thread> threads(num_threads-1);
std::vector<std::future<void>> futures(num_threads-1);
join_threads joiner(threads); // RAII管理线程
for (int i = 0; i < num_threads-1; ++i) {
    Iterator block_end = block_start;
    std::advance(block_end, block_size);
    // 创建任务封装无返回值的并行任务
    std::packaged_task<void()> task([=]{ std::for_each(block_start, block_end, f); });
    futures[i] = task.get_future();
    threads[i] = std::thread(std::move(task));
    block_start = block_end;
}
// 主线程处理最后一块
std::for_each(block_start, last, f);
// 等待并获取工作线程的异常
for (auto &fu : futures) fu.get();
```

- **`std::async` 版本**：类似于并行 `std::accumulate` 的实现。递归地将区间平分：对前半部分通过 `std::async` 异步调用自身，后半部分直接调用。在递归的数据区间太小时转为串行调用 `std::for_each`。调用 `future.get()` 可以获得工作线程的异常并传播。

```cpp
  unsigned long const length=std::distance(first,last);
  if(!length) return;
  unsigned long const min_per_thread=25;
  if(length<(2*min_per_thread)) { 
      std::for_each(first,last,f); //数据量过少，直接调用
  }
  else {
    Iterator const mid_point=first+length/2;
    std::future<void> first_half=std::async(&parallel_for_each<Iterator,Func>,
                                            first,mid_point,f); //异步调用
    parallel_for_each(mid_point,last,f);  // 当前线程直接调用
    first_half.get();  // 支持异常传播
  }
```

#### 8.5.2 并行版`std::find`

- **算法特性**：`std::find` 一旦找到目标元素，即可停止搜索，无需处理剩余元素，因此需要在线程间设置一个**共享标志**来指示已找到目标。
- **共享标志和结果**：使用一个 `std::atomic<bool> done_flag` 表示是否找到目标，同时使用一个 `std::promise<Iterator>`（及其 `future`）来传递查找结果或异常。
- **异常处理**：若工作线程抛出异常，将异常存储到 `promise` 中，再置 `done_flag = true`。可能出现多个线程同时找到或抛出，但这为良性竞争，先返回者则为最终值。
- **线程创建与汇合**：最后一个块由主线程处理。所有线程结束后，检查 `done_flag`：如果为 `false`，说明没找到，否则通过 `promise.get_future().get()` 获取结果（或重新抛出异常）。

```cpp
template<typename Iterator,typename MatchType>
Iterator parallel_find(Iterator first,Iterator last,MatchType match)
{
  struct find_element  // 1
  {
    void operator()(Iterator begin,Iterator end, MatchType match,
                    std::promise<Iterator>* result, std::atomic<bool>* done_flag) {
      try {
        for(;(begin!=end) && !done_flag->load();++begin) {
          if(*begin==match) {
            result->set_value(begin);  // 3
            done_flag->store(true);  // 4
            return;
          }
        }
      }
      catch(...) {
        try {
          result->set_exception(std::current_exception());
          done_flag->store(true);
        }
        catch(...) {} //若promise已设置，会抛出异常，可以捕获并丢弃
      }
    }
  };

  unsigned long const length=std::distance(first,last);
  if(!length) return last;
    
  unsigned long const num_threads=...; //根据每线程最小处理数与硬件线程支持数决定
  // 将数组分块，创建线程处理
  unsigned long const block_size=length/num_threads;

  std::promise<Iterator> result;  // 8
  std::atomic<bool> done_flag(false);  // 9
  std::vector<std::thread> threads(num_threads-1);
  {  // 10
    join_threads joiner(threads);
    
    Iterator block_start=first;
    for(unsigned long i=0;i<(num_threads-1);++i)
    {
      Iterator block_end=block_start;
      std::advance(block_end,block_size);
      threads[i]=std::thread(find_element(),  // 11
                             block_start,block_end,match,
                             &result,&done_flag);
      block_start=block_end;
    }
    //主线程调用 find_element 处理最后块
    find_element()(block_start,last,match,&result,&done_flag);  // 12
  } // 等待所有线程结束
  if(!done_flag.load())  //13
  {
    return last;
  }
  return result.get_future().get();  // 14
}
```

**`std::async` 版本**：通过额外参数将 `done_flag` 传递给递归函数（`parallel_find_impl`）。若区间很小，就在当前线程内顺序查找；否则分为两半：对后半部分调用 `std::async` 异步查找，对前半部分递归查找。若前半没有找到（返回值等于中点），则等待异步结果；否则直接返回前半结果。遇异常时将 `done=true` 并重新抛出，由 `future.get()` 传递异常。

```cpp
template<typename Iterator,typename MatchType>  // 1
Iterator parallel_find_impl(Iterator first,Iterator last,MatchType match,
                            std::atomic<bool>& done)
{
  try
  {
    unsigned long const length=std::distance(first,last);
    unsigned long const min_per_thread=25;  // 2
    if(length<(2*min_per_thread))  // 数据区间很小，直接查找
    {
      for(;(first!=last) && !done.load();++first)  // 4
      {
        if(*first==match)
        {
          done=true;  // 5
          return first;
        }
      }
      return last;  // 6
    }
    else
    { 
      Iterator const mid_point=first+(length/2);  // 7
      std::future<Iterator> async_result=
        std::async(&parallel_find_impl<Iterator,MatchType>,  // 异步后半
                   mid_point,last,match,std::ref(done));
      Iterator const direct_result=
        parallel_find_impl(first,mid_point,match,done);  // 正常递归前半
      return (direct_result==mid_point)?
        async_result.get():direct_result;  // 前半部分若找到直接返回，否则等待异步结果
    }
  }
  catch(...)
  {
    done=true;  // 11
    throw;
  }
}

template<typename Iterator,typename MatchType>
Iterator parallel_find(Iterator first,Iterator last,MatchType match)
{
  std::atomic<bool> done(false);
  return parallel_find_impl(first,last,match,done);  // 12
}
```

#### 8.5.3 并行版`std::partial_sum`

`std::partial_sum` 需计算每个元素的前缀和，天然依赖顺序，不可直接每块独立计算。常见的并行思路有两种：

- 块方式（分块后汇总）

  - **基本思想**：将数据分成若干块。每块独立执行 `std::partial_sum`，得到本块内的部分和序列。然后，依次将前一块的最后元素加到后一块的所有元素上。
  - 示例：序列 `[1,2,3,4,5,6,7,8,9]` 分成 `[1,2,3]`、`[4,5,6]`、`[7,8,9]` 三块。各块执行后得到 `[1,3,6]`、`[4,9,15]`、`[7,15,24]`；将第一块末尾 `6` 加到第二块得到 `[10,15,21]`，再将第二块末尾 `21` 加到第三块，最终得到 `[28,36,55]` 等。
  - **异常传播**：`process_chunk` 中捕获异常并调用 `end_value->set_exception(...)`，则下一个块在 `get()` 时会再次抛出该异常。若最后一个块发生异常，则会在主线程抛出。

  - **缺陷**：当处理器数量大于元素个数时，这种方式就无法正常工作了。如果还是将工作划分给每个处理器，那这种情况下，每个处理器都等待前一个处理器任务完成，不再有并行部分。因此该方法适合线程数量少的场景。

```cpp
template<typename Iterator>
void parallel_partial_sum(Iterator first,Iterator last)
{
  typedef typename Iterator::value_type value_type;

  unsigned long const length=std::distance(first,last);
  if(!length) return last;

  unsigned long const num_threads=...; //根据每线程最小处理数与硬件线程支持数决定

  unsigned long const block_size=length/num_threads;

  typedef typename Iterator::value_type value_type;

  std::vector<std::thread> threads(num_threads-1);  //线程容器
  std::vector<std::promise<value_type> >
    end_values(num_threads-1);  // 每个线程（当前数据块的）末尾元素值
  std::vector<std::future<value_type> >
    previous_end_values;  // 前一个数据块的末尾元素值
  previous_end_values.reserve(num_threads-1);  
  join_threads joiner(threads);

  Iterator block_start=first;
  for(unsigned long i=0;i<(num_threads-1);++i)
  {
    Iterator block_last=block_start;
    std::advance(block_last,block_size-1);  // 17
    threads[i]=std::thread(process_chunk(),  // 18
                           block_start,block_last,
                           (i!=0)?&previous_end_values[i-1]:0,
                           &end_values[i]);
    block_start=block_last;
    ++block_start;  // 19
    previous_end_values.push_back(end_values[i].get_future());  //更新前一块的末尾元素值
  }
  Iterator final_element=block_start;
  std::advance(final_element,std::distance(block_start,last)-1);  
  process_chunk()(block_start,final_element,  //主线程处理最后一份数据块
                  (num_threads>1)?&previous_end_values.back():0,
                  0);
}

// 每块的处理函数
struct process_chunk 
{
void operator()(Iterator begin,Iterator last,
                std::future<value_type>* previous_end_value,
                std::promise<value_type>* end_value)
{
  try
  {
    Iterator end=last;
    ++end;
    std::partial_sum(begin,end,begin);  // 计算本块内部前缀和
    if(previous_end_value)  
    {
      value_type& addend=previous_end_value->get();  // 等待前块最后值
      *last+=addend;  // 本块最后元素加上前块结果
      if(end_value)
      {
        end_value->set_value(*last);  //先更新本块末尾元素，避免其它线程等待过久
      }
      std::for_each(begin,last,[addend](value_type& item)  //后续再更新其它数据块
                    {
                      item+=addend;
                    });
     }
     else if(end_value)
     {
       end_value->set_value(*last);  //无前块数据，直接更新末尾元素
     }
   }
   catch(...)  //异常捕获
   {
     if(end_value)
     {
       end_value->set_exception(std::current_exception());  
     }
     else
     {
       throw;  // 没有end_value说明在主线程，直接抛出异常
     }
   }
 }
};
```

- 以2的幂级数为距离的算法（逐级传播，类似 SIMD）

  - **基本思想**：借鉴并行前缀和算法（如段树），依次按间隔 1、2、4、… 倍增地把前缀值累加到后面。每轮所有元素同时执行一次加法，然后同步。示例 `[1,2,3,4,5,6,7,8,9]`：
    - 步骤1（stride=1）：每个索引 `i>=1` 的元素加上其前一个元素，得到 `[1,3,5,7,9,11,13,15,17]`。
    - 步骤2（stride=2）：再加上前2个元素，得到 `[1,3,6,10,14,18,22,26,30]`。
    - 步骤3（stride=4）：再加上前4个，得到 `[1,3,6,10,15,21,28,36,44]`。
    - 步骤4（stride=8）：再加上前8个（只有最后元素受影响），得到最终 `[1,3,6,10,15,21,28,36,45]`。
      每一步都需要所有线程先完成自己的加法操作，然后等待同步（用栅栏）。这种做法并行度高：假设有 N 个元素，就需要 O(log N) 步，每步可并行处理，因此适合大规模并行环境。

  - **线程与缓冲区**：创建与元素数目相同的线程，每个线程只处理一个元素 `i`（0 到 N-1）。两个数组交替作为源和目标：如果上一步结果存在缓冲区 `buffer` 中，下一步读 `buffer` 写回原数组，否则反之。
  - **栅栏实现**：使用一个简单的**栅栏（barrier）**来同步步骤。每一轮操作后调用 `b.wait()` 确保所有线程都完成当前步，然后才能进行下一步。
  - **复杂度和适用性**：此方法总共需约 `O(log N)` 步，每步并行度高，但与块方式相比多了对数倍的步骤。适合处理器资源远多于数据量的超并行系统；而块方式则在线程不多或数据规模与处理器相近时更有效。

```cpp
struct barrier {
  std::atomic<unsigned> count, spaces, generation;
public:
  barrier(unsigned n): count(n), spaces(n), generation(0) {}
  void wait() {
    unsigned gen = generation.load();
    if (--spaces == 0) {
      //每一轮最后完成的线程更新计数器
      spaces = count.load();
      ++generation;
    } else {
      while (generation.load() == gen) std::this_thread::yield();
    }
  }
  void done_waiting() {  // 线程工作完成后调用
    //更新总线程数
    --count;
    // 也要更新spaces值 (避免spaces被旧的count初始化，从而大于期望值，使得部分线程持续等待)
    if (--spaces == 0) {
      spaces = count.load();
      ++generation;
    }
  }
};

template<typename Iterator>
void parallel_partial_sum(Iterator first,Iterator last)
{
  typedef typename Iterator::value_type value_type;

  struct process_element  // 1
  {
    void operator()(Iterator first,Iterator last,
                    std::vector<value_type>& buffer,
                    unsigned i,barrier& b)
    {
      value_type& ith_element=*(first+i);
      bool update_source=false;

      for(unsigned step=0,stride=1;stride<=i;++step,stride*=2)
      {
        value_type const& source=(step%2)?  //根据step交替使用源数据和缓存作为源和目标
          buffer[i]:ith_element;

        value_type& dest=(step%2)?
          ith_element:buffer[i];

        value_type const& addend=(step%2)?  
          buffer[i-stride]:*(first+i-stride);

        dest=source+addend;  
        update_source=!(step%2);
        b.wait();  //等待其它线程完成当前步骤
      }
      if(update_source)  // 6
      {
        ith_element=buffer[i];
      }
      b.done_waiting();  // 当前线程工作完成，更新总线程数
    }
  };

  unsigned long const length=std::distance(first,last);
  
  if(length<=1)
    return;

  std::vector<value_type> buffer(length);
  barrier b(length);

  std::vector<std::thread> threads(length-1);  // 8
  join_threads joiner(threads);

  Iterator block_start=first;
  for(unsigned long i=0;i<(length-1);++i)
  {
    threads[i]=std::thread(process_element(),first,last,  // 9
                           std::ref(buffer),i,std::ref(b));
  }
  process_element()(first,last,buffer,length-1,b);  // 10
}
```

------

## 9 高级线程管理

### 9.1 线程池

线程池（Thread Pool）类似于公司为员工提供共用车辆的调度机制。在并发系统中，不可能为每个任务都创建新的线程，线程池通过维护一个固定数量的工作线程和一个任务队列，来并发执行提交的任务。用户将任务提交到线程池后，这些任务被挂在一个线程安全的队列中，工作线程不断从队列中取出任务并执行；当一个任务执行完成后，线程会重新回到队列中取下一个任务。在创建线程池时，设计者需要考虑可用线程数量、任务分配方式、以及是否需要等待任务完成等关键问题。下面从最简单的线程池实现开始讲解。

#### 9.1.1 简单的线程池

最简单的线程池实现中，通常会创建一个固定数量的工作线程（一般等于`std::thread::hardware_concurrency()`返回的并发数）。线程池类`thread_pool`维护以下主要成员：

- 一个原子标志`done`，用于指示线程池是否正在关闭。
- 一个线程安全的队列`work_queue`，存放待执行的任务（任务被封装为`std::function<void()>`）。
- 一个`std::vector<std::thread>`用于存放所有工作线程。
- 一个辅助的`join_threads`对象用于析构时等待所有线程结束。

当线程池构造时，会查询硬件可用的并发线程数，并启动相应数量的工作线程。每个线程都会执行`worker_thread()`成员函数，其核心逻辑是一个循环：只要`done`标志为假（线程池未关闭），就尝试从`work_queue`队列中弹出一个任务并执行。具体代码为：

```cpp
class thread_pool
{
  // 成员声明的顺序很重要：必须保证done和work_queue在线程容器之前，threads在join_threads之前，确保资源安全析构。
  std::atomic_bool done;
  thread_safe_queue<std::function<void()> > work_queue;  // 1
  std::vector<std::thread> threads;  // 2
  join_threads joiner;  // 3

  void worker_thread()
  {
    while(!done) {
      std::function<void()> task;
      if(work_queue.try_pop(task)) {
        task();  // 执行任务
      }
      else {
        std::this_thread::yield();  //无任务时让出CPU
      }
    }
  }

public:
  thread_pool():
    done(false),joiner(threads)
  {
    unsigned const thread_count=std::thread::hardware_concurrency();  // 8

    try
    {
      for(unsigned i=0;i<thread_count;++i)
      {
        threads.push_back( 
          std::thread(&thread_pool::worker_thread,this));  // 9
      }
    }
    catch(...)
    {
      done=true;  // 10
      throw;
    }
  }

  ~thread_pool()
  {
    done=true;  // 11
  }

  template<typename FunctionType>
  void submit(FunctionType f)
  {
    work_queue.push(std::function<void()>(f));  // 12
  }
};
```

通过以上设计，线程池可以接受任务而不需要调用者等待任何返回值：用户将可调用对象包装为`std::function<void()>`并通过`submit()`提交到队列中。工作线程会并行执行这些任务，不相互等待，适用于任务不需要返回结果或任务本身含有阻塞操作的场景。然而，这种简单线程池功能有限，在某些情况下可能导致死锁或不易扩展。

#### 9.1.2 等待线程池中的任务

在简单线程池中，`submit()`函数只是把任务放入队列，无法让调用者等待任务完成或获取结果。为了支持等待任务完成以及返回结果，需要让`submit()`返回一个句柄（`future`）。这里通过将任务包装为`std::packaged_task`并返回对应的`std::future`来实现：

- 修改后的`submit()`返回`std::future<result_type>`，其中`result_type`是任务可调用对象的返回类型。
- 将函数对象`f`封装到`std::packaged_task<result_type()>`中，并通过`task.get_future()`得到对应的`future`。
- 由于`std::packaged_task`是不可拷贝的，只能移动，因此不能继续使用`std::function`来存储任务；这里使用了一个自定义的`function_wrapper`类来做类型擦除，使队列可以保存任意可移动的可调用对象。
- 将任务（`std::packaged_task`）移动到线程安全队列中，然后返回先前获取的`future`给调用者。调用者可以通过这个`future`等待任务执行完成并取得返回值。

```cpp
//类型擦除器，与std::function实现类似
class function_wrapper 
{
  struct impl_base {
    virtual void call()=0;
    virtual ~impl_base() {}
  };

  std::unique_ptr<impl_base> impl;
  template<typename F>
  struct impl_type: impl_base
  {
    F f;
    impl_type(F&& f_): f(std::move(f_)) {}
    void call() { f(); }
  };
public:
  template<typename F>
  function_wrapper(F&& f):
    impl(new impl_type<F>(std::move(f)))
  {}

  void operator()() { impl->call(); }

  function_wrapper() = default;

  function_wrapper(function_wrapper&& other):
    impl(std::move(other.impl))
  {}
 
  function_wrapper& operator=(function_wrapper&& other)
  {
    impl=std::move(other.impl);
    return *this;
  }

  function_wrapper(const function_wrapper&)=delete;
  function_wrapper(function_wrapper&)=delete;
  function_wrapper& operator=(const function_wrapper&)=delete;
};

// 对线程池的部分修改
class thread_pool
{
  thread_safe_queue<function_wrapper> work_queue;  // 使用function_wrapper，而非使用std::function

public:
  // 修改后的`submit()`返回`std::future<result_type>`
  template<typename FunctionType>
  std::future<typename std::result_of<FunctionType()>::type>  // 1
    submit(FunctionType f)
  {
    typedef typename std::result_of<FunctionType()>::type
      result_type;  // 2
    
    std::packaged_task<result_type()> task(std::move(f));  // 3
    std::future<result_type> res(task.get_future());  // 4
    work_queue.push(std::move(task));  // 5
    return res;  // 6
  }
};
```

通过这种改进，线程池既能并发处理任务，又能让调用者等待任务完成并获得返回结果。

#### 9.1.3 等待依赖任务

简单线程池适用于任务之间相互独立的场景，但当任务存在依赖关系时就可能出问题，例如并行快速排序。快速排序将序列分为比基准值小和大的两部分，然后递归排序。若直接用线程池递归实现，不注意控制，很可能出现所有线程都等待某些子任务完成而无线程可用，从而造成死锁。

为了解决这一问题，可在等待任务完成的同时，让等待的线程去执行队列中尚未完成的任务。一个简单的方法是在`thread_pool`中增加一个`run_pending_task()`函数，用来执行队列中的未完成任务。

```cpp
void thread_pool::run_pending_task()
{
  function_wrapper task;
  if(work_queue.try_pop(task)) {
    task();
  } else {
    std::this_thread::yield();
  }
}
```

下面以基于线程池的快速排序实现为例：

```cpp
template<typename T>
struct sorter  // 1
{
  thread_pool pool;  // 2

  std::list<T> do_sort(std::list<T>& chunk_data)
  {
    if(chunk_data.empty())
    {
      return chunk_data;
    }

    std::list<T> result;
    result.splice(result.begin(),chunk_data,chunk_data.begin());
    T const& partition_val=*result.begin();
    
    typename std::list<T>::iterator divide_point=
      std::partition(chunk_data.begin(),chunk_data.end(),
                     [&](T const& val){return val<partition_val;});

    std::list<T> new_lower_chunk;
    new_lower_chunk.splice(new_lower_chunk.end(),
                           chunk_data,chunk_data.begin(),
                           divide_point);

    std::future<std::list<T> > new_lower=  //对较小一半的排序任务提交到线程池
      pool.submit(std::bind(&sorter::do_sort,this,
                            std::move(new_lower_chunk)));

    std::list<T> new_higher(do_sort(chunk_data)); //对较大一半在当前线程递归排序

    result.splice(result.end(),new_higher);
    // 循环检查子任务是否完成
    while(!new_lower.wait_for(std::chrono::seconds(0)) ==
      std::future_status::timeout)
    {
      pool.run_pending_task();  //如果未完成，当前线程去拿取任务执行 
    }

    result.splice(result.begin(),new_lower.get());
    return result;
  }
};

template<typename T>
std::list<T> parallel_quick_sort(std::list<T> input)
{
  if(input.empty())
  {
    return input;
  }
  sorter<T> s;

  return s.do_sort(input);
}
```

通过新增的`run_pending_task()`接口，线程池可以在任何时刻让空闲的线程去处理尚未完成的子任务，避免了因固定线程数造成的死锁和资源浪费。上述示例也展示了如何将线程池与`std::future`结合使用，使得任务之间的依赖关系得到适当处理。

#### 9.1.4 避免队列中的任务竞争

上面的改进使线程池功能更强大，但仍然存在性能瓶颈。当多个线程同时向同一个全局任务队列`pool_work_queue`提交或取任务时，会出现激烈的竞争，导致性能下降。为了减少这种竞争，可为每个线程维护一个**本地任务队列**，每个线程优先从自己的本地队列取任务，这样就不会和其他线程竞争同一个队列。线程池的修改如下：

```cpp
class thread_pool
{
  thread_safe_queue<function_wrapper> pool_work_queue;

  typedef std::queue<function_wrapper> local_queue_type;  // 1
  static thread_local std::unique_ptr<local_queue_type>
    local_work_queue;  // 2
  
  void worker_thread()
  {
    local_work_queue.reset(new local_queue_type);  // 3
    while(!done)
    {
      run_pending_task();
    }
  }

public:
  template<typename FunctionType>
  std::future<typename std::result_of<FunctionType()>::type>
    submit(FunctionType f)
  {
    typedef typename std::result_of<FunctionType()>::type result_type;

    std::packaged_task<result_type()> task(f);
    std::future<result_type> res(task.get_future());
    if(local_work_queue)  // 4
    {
      local_work_queue->push(std::move(task));
    }
    else
    {
      pool_work_queue.push(std::move(task));  // 5
    }
    return res;
  }

  void run_pending_task()
  {
    function_wrapper task;
    if(local_work_queue && !local_work_queue->empty())  // 6
    {
      task=std::move(local_work_queue->front());
      local_work_queue->pop();
      task();
    }
    else if(pool_work_queue.try_pop(task))  // 7
    {
      task();
    }
    else
    {
      std::this_thread::yield();
    }
  }
// rest as before
};
```

- 定义一个线程本地的任务队列`local_work_queue`，使用`thread_local`的指针管理。每个工作线程在启动时，都初始化自己的本地队列。
- 在`submit()`中，如果当前线程有自己的本地队列，就将新任务推入该本地队列；否则（非线程池线程），就推送到全局队列`pool_work_queue`。
- 在`run_pending_task()`中，线程首先检查其本地队列是否非空；如果有任务，则从本地队列弹出并执行。如果本地队列为空，再尝试从全局队列弹出任务；如果全局队列也空，则调用`yield()`让出CPU。

由于每个线程的本地队列只被该线程访问，因而可以使用非线程安全的容器（如`std::queue`）来实现，这样就避免了对单个全局队列的频繁锁竞争。

该改进显著降低了队列操作的争用开销，但仍有个问题：如果任务分配不均，可能出现某些线程的本地队列积累大量任务而其他线程空闲的情况。为了解决这个问题，可引入**工作窃取（Work Stealing）**机制。

#### 9.1.5 窃取任务

工作窃取机制允许空闲线程从其他线程的本地队列中窃取任务，以更均匀地分配负载。为此，需要将本地队列改为可被其他线程安全访问的结构，并为线程池提供扫描其它队列的能力。给出了一个简单的基于锁的工作窃取队列（`work_stealing_queue`）实现：

```cpp
class work_stealing_queue
{
private:
  typedef function_wrapper data_type;
  std::deque<data_type> the_queue;  // 1
  mutable std::mutex the_mutex;

public:
  work_stealing_queue()
  {}

  work_stealing_queue(const work_stealing_queue& other)=delete;
  work_stealing_queue& operator=(
    const work_stealing_queue& other)=delete;

  void push(data_type data)  // 2
  {
    std::lock_guard<std::mutex> lock(the_mutex);
    the_queue.push_front(std::move(data));
  }

  bool empty() const
  {
    std::lock_guard<std::mutex> lock(the_mutex);
    return the_queue.empty();
  }

  bool try_pop(data_type& res)  // 3
  {
    std::lock_guard<std::mutex> lock(the_mutex);
    if(the_queue.empty())
    {
      return false;
    }

    res=std::move(the_queue.front());
    the_queue.pop_front();
    return true;
  }

  bool try_steal(data_type& res)  // 4
  {
    std::lock_guard<std::mutex> lock(the_mutex);
    if(the_queue.empty())
    {
      return false;
    }

    res=std::move(the_queue.back());
    the_queue.pop_back();
    return true;
  }
};
```

- 内部用`std::deque<function_wrapper>`存储数据，并用互斥锁保护。
- `push()`和`try_pop()`从队列头部进行操作（LIFO），用于本地线程推入和弹出最新任务。
- `try_steal()`则从队列尾部弹出任务（FIFO），供其他线程窃取。

这种设计保证了本地线程优先处理自己最近提交的任务（有利于数据局部性），而当其他线程尝试窃取时，取走较老的任务以尽量减少与本地`pop`操作的冲突。

在线程池中使用工作窃取队列的完整结构如下：

```cpp
class thread_pool
{
  typedef function_wrapper task_type;

  std::atomic_bool done;
  thread_safe_queue<task_type> pool_work_queue;
  std::vector<std::unique_ptr<work_stealing_queue> > queues;  // 1
  std::vector<std::thread> threads;
  join_threads joiner;

  static thread_local work_stealing_queue* local_work_queue;  // 2
  static thread_local unsigned my_index;

  void worker_thread(unsigned my_index_)
  {
    my_index=my_index_;
    local_work_queue=queues[my_index].get();  // 3
    while(!done)
    {
      run_pending_task();
    }
  }

  bool pop_task_from_local_queue(task_type& task)
  {
    return local_work_queue && local_work_queue->try_pop(task);
  }

  bool pop_task_from_pool_queue(task_type& task)
  {
    return pool_work_queue.try_pop(task);
  }

  bool pop_task_from_other_thread_queue(task_type& task)  // 4
  {
    // 遍历所有其他线程的`work_stealing_queue`并尝试`try_steal()`。
    for(unsigned i=0;i<queues.size();++i)
    {
      // 为了避免所有线程都从同一个队列开始窃取，每个线程从其索引+1位置开始循环  
      unsigned const index=(my_index+i+1)%queues.size();  
      if(queues[index]->try_steal(task))
      {
        return true;
      }
    }
    return false;
  }

public:
  thread_pool():
    done(false),joiner(threads)
  {
    unsigned const thread_count=std::thread::hardware_concurrency();

    try
    {
      for(unsigned i=0;i<thread_count;++i)
      {
        queues.push_back(std::unique_ptr<work_stealing_queue>(  // 6
                         new work_stealing_queue));
        threads.push_back(
          std::thread(&thread_pool::worker_thread,this,i));
      }
    }
    catch(...)
    {
      done=true;
      throw;
    }
  }

  ~thread_pool()
  {
    done=true;
  }

  template<typename FunctionType>
  std::future<typename std::result_of<FunctionType()>::type> submit(
    FunctionType f)
  { 
    typedef typename std::result_of<FunctionType()>::type result_type;
    std::packaged_task<result_type()> task(f);
    std::future<result_type> res(task.get_future());
    if(local_work_queue)
    {
      local_work_queue->push(std::move(task));
    }
    else
    {
      pool_work_queue.push(std::move(task));
    }
    return res;
  }

  void run_pending_task()
  {
    task_type task;
    if(pop_task_from_local_queue(task) ||  // 从本地队列取
       pop_task_from_pool_queue(task) ||  // 或从全局队列取
       pop_task_from_other_thread_queue(task))  // 或从其他线程窃取
    {
      task();
    }
    else
    {
      std::this_thread::yield();
    }
  }
};
```

- 线程池为每个线程都创建一个独立的`work_stealing_queue`（保存在`queues`向量中）。每个线程在启动时会记录自己的索引`my_index`并指向对应的本地队列。
- `submit()`操作仍然优先放入本地队列，否则推送到全局队列。
- `run_pending_task()`扩展为先尝试从本地队列取任务，再尝试全局队列，最后遍历其它线程的本地队列进行窃取。

到此为止，线程池通过以上一系列改进——返回`future`等待结果、任务依赖时动态执行未完成任务、每线程本地队列以及工作窃取——实现了功能强大且性能较优的设计。虽然仍有更多优化空间（如自适应线程数量调整、更加高效的无锁队列等），但这些特性已能满足大多数复杂并发场景的需求。

------

好的，我将逐节总结第9.2节“中断线程”的核心概念与关键技术实现，包括中断机制的设计、interruptible_thread 的实现方式、条件变量等待的中断处理方法等，并用简化示例说明每个技术要点。请稍等，我会整理成结构清晰的学习笔记文档。

### 9.2 中断线程

线程中断提供了一种“协作式”终止线程的机制：当某些条件（如计算完成、出错或用户取消）满足时，可以给线程发送“停止”请求，让它尽快结束当前任务并清理资源。C++11 标准本身没有内建的线程中断机制（不过后续有 `std::jthread` 和 `stop_token` 提案），我们可以通过自定义类来实现这一功能，而这种机制可以统一用于各种需要中止线程的场景。

#### 9.2.1 启动和中断线程

```cpp
class interrupt_flag
{
public:
  void set();
  bool is_set() const;
};
thread_local interrupt_flag this_thread_interrupt_flag;  //该标志记录当前线程是否被请求中断

class interruptible_thread
{
  std::thread internal_thread;
  interrupt_flag* flag;
public:
  template<typename FunctionType>
  interruptible_thread(FunctionType f)
  {
    std::promise<interrupt_flag*> p;  
    internal_thread=std::thread([f,&p]{ 
      p.set_value(&this_thread_interrupt_flag); // 新线程调用接口前设置flag，确保flag有效
      f();  
    });
    flag=p.get_future().get();  //主线程获取新线程的flag标志
  }
  void interrupt()
  {
    if(flag)
    {
      flag->set();  // 6
    }
  }
};
```

- **接口设计**：构造一个 `interruptible_thread` 类，其对外接口与 `std::thread` 相同，但额外增加了 `interrupt()` 函数，用于请求中断线程。类内部使用 `std::thread` 来管理实际线程，以及一个指向**中断标志** 的指针。
- **中断标志**：使用`thread_local`声明，记录当前线程是否被请求中断。
- **中断操作**：`interrupt()` 函数将调用标志的 `set()` 设置为`true`

#### 9.2.2 检查线程是否中断

- **中断检查点**：在可中断线程的执行过程中，需要在合适的地方调用 `interruption_point()` 函数，该函数检查当前线程的中断标志：

  ```cpp
  void interruption_point() {
    if (this_thread_interrupt_flag.is_set()) {
      throw thread_interrupted();
    }
  }
  ```

  如果标志被设置，则抛出 `thread_interrupted` 异常。在执行循环或任务时，可在每次迭代前调用此函数，例如：

  ```cpp
  while (!done) {
    interruption_point();
    process_next_item();
  }
  ```

  这样线程在每轮处理前都会检查是否有中断请求，从而决定是否提前退出。

#### 9.2.3 中断等待——条件变量

- **等待中的中断**：线程可能在等待 `std::condition_variable` 时阻塞（例如等待队列非空），此时它不会主动调用 `interruption_point()`。为了让等待状态也能响应中断请求，需要在中断时唤醒等待的线程，并在醒来后立即进行中断检查。
- **基本思路**：为线程关联一个条件变量指针，在中断请求时唤醒这个等待线程。

```cpp
class interrupt_flag
{
  std::atomic<bool> flag;
  std::condition_variable* thread_cond;
  std::mutex set_clear_mutex;

public:
  interrupt_flag():
    thread_cond(0)
  {}

  void set()
  {
    flag.store(true,std::memory_order_relaxed);
    std::lock_guard<std::mutex> lk(set_clear_mutex);
    //若关联了条件变量，则通知唤醒这个线程  
    if(thread_cond)
    {
      thread_cond->notify_all();
    }
  }

  bool is_set() const
  {
    return flag.load(std::memory_order_relaxed);
  }

  void set_condition_variable(std::condition_variable& cv)
  {
    std::lock_guard<std::mutex> lk(set_clear_mutex);
    thread_cond=&cv;
  }

  void clear_condition_variable()
  {
    std::lock_guard<std::mutex> lk(set_clear_mutex);
    thread_cond=0;
  }

  struct clear_cv_on_destruct
  {
    ~clear_cv_on_destruct()
    {
      this_thread_interrupt_flag.clear_condition_variable();
    }
  };
};
//当线程准备等待cv时，先将cv的地址存入线程的interrupt_flag，然后调用cv.wait(lk)
void interruptible_wait(std::condition_variable& cv, std::unique_lock<std::mutex>& lk) {
  interruption_point();
  this_thread_interrupt_flag.set_condition_variable(cv);  // 关联条件变量
  cv.wait(lk);                                         // 阻塞等待
  this_thread_interrupt_flag.clear_condition_variable(); // 清除关联
  interruption_point();
}
```

- **问题和改进**：上述实现有两个主要问题：
  - 如果 `cv.wait()` 抛出异常（或提前退出），就不会执行清除关联指针的语句，可能导致下次中断时错误地认为条件变量仍在等待上。
  - 存在竞态：如果在调用 `set_condition_variable()` 和实际进入 `wait()` 之间有时间差，且此时调用了 `interrupt()`，则线程还未真正开始等待，`notify_all()` 不会唤醒它。
- **使用超时循环**：一种常见的解决方案是用 `wait_for` 加短超时循环等待：在每次小超时后检查中断标志，直到谓词满足或被中断为止。例如：

```cpp
template<typename Predicate>
void interruptible_wait(std::condition_variable& cv,
                        std::unique_lock<std::mutex>& lk,
                        Predicate pred) {
  interruption_point();
  this_thread_interrupt_flag.set_condition_variable(cv);
  interrupt_flag::clear_cv_on_destruct guard;
  while (!this_thread_interrupt_flag.is_set() && !pred()) {
    cv.wait_for(lk, std::chrono::milliseconds(1));  // 每隔 1ms 触发一次检查
  }
  interruption_point();
}
```

这种方式增加了等待被“伪唤醒”的次数，但仍可有效地在等待过程中响应中断请求。超时循环方式的缺点是会略微增加 CPU 消耗和上下文切换，但实现较为简单，无需深入了解条件变量内部。

#### 9.2.4 使用 `std::condition_variable_any` 中断等待

- **多锁种类支持**：`std::condition_variable_any` 能与任意可锁对象一起使用，因此可以利用这一点设计自定义锁来同时锁住中断标志的内部互斥量和用户的互斥锁，从而消除上面竞态条件。
- **自定义锁实现**：`interrupt_flag` 提供一个 `wait(cv, lk)` 模板方法，其中定义一个嵌套 `custom_lock` 结构：

```cpp
class interrupt_flag
{
  std::atomic<bool> flag;
  std::condition_variable* thread_cond;
  std::condition_variable_any* thread_cond_any;
  std::mutex set_clear_mutex;

public:
  interrupt_flag(): 
    thread_cond(0),thread_cond_any(0)
  {}

  void set()
  {
    flag.store(true,std::memory_order_relaxed);
    std::lock_guard<std::mutex> lk(set_clear_mutex);
    if(thread_cond)
    {
      thread_cond->notify_all();
    }
    else if(thread_cond_any)
    {
      thread_cond_any->notify_all();
    }
  }

  template<typename Lockable>
  void wait(std::condition_variable_any& cv,Lockable& lk)
  {
    struct custom_lock
    {
      interrupt_flag* self;
      Lockable& lk;

      custom_lock(interrupt_flag* self_,
                  std::condition_variable_any& cond,
                  Lockable& lk_):
        self(self_),lk(lk_)
      {
        self->set_clear_mutex.lock();  // 先锁住内部互斥量set_clear_mutex
        self->thread_cond_any=&cond;  // 设置当前condition_variable_any实例
      }

      void unlock()  //解锁外部锁和内部互斥量
      {
        lk.unlock();
        self->set_clear_mutex.unlock();
      }

      void lock() //重新锁定内部互斥量和外部锁
      {
        std::lock(self->set_clear_mutex,lk);  // 4
      }

      ~custom_lock()
      {
        self->thread_cond_any=0;  // 取消关联条件变量
        self->set_clear_mutex.unlock(); //解锁内部互斥量，外部锁由用户控制解锁
      }
    };
    custom_lock cl(this,cv,lk); //调用时lk已被锁住
    interruption_point();
    cv.wait(cl);
    interruption_point();
  }
  // rest as before
};

template<typename Lockable>
void interruptible_wait(std::condition_variable_any& cv,
                        Lockable& lk)
{
  this_thread_interrupt_flag.wait(cv,lk);
}
```

这样做的效果是：

- 在调用 `cv.wait(cl)` 之前，内部互斥量一直被锁住且已设置好条件变量指针，可以安全检查中断标志；
- 在进入阻塞等待时，`custom_lock::unlock()` 会同时释放外部锁和内部互斥量，使中断请求时可以获得内部互斥量并调用 `cv.notify_all()`；
- 等待结束后（被通知或虚假唤醒），`custom_lock::lock()` 会重新获取两把锁，之后析构函数清除指针并解锁内部互斥量。

如上所述，自定义锁保证了在调用 `wait()` 的时机上原子性：线程要么在等待之前就看到中断标志，要么在等待期间被唤醒后重新检查。这一机制避免了前面所述的竞态条件，使得使用 `condition_variable_any` 进行中断等待变得可行且高效。

#### 9.2.5 中断其他阻塞调用

- 对于其他阻塞操作（如等待 `std::future`），同样可以采取超时轮询的方式来响应中断。例如，对 `std::future<T>` 使用 `wait_for` 1ms 循环：

  ```cpp
  template<typename T>
  void interruptible_wait(std::future<T>& f) {
    while (!this_thread_interrupt_flag.is_set()) {
      if (f.wait_for(std::chrono::milliseconds(1)) == std::future_status::ready) {
        break;
      }
    }
    interruption_point();
  }
  ```

  在此循环中，如果 `interrupt_flag` 被设置则退出，否则继续每隔 `1ms` 检查 `future` 是否已就绪。这种做法会增加若干次唤醒和标志检查，但可以让线程在等待期内尽快响应中断。类似地，等待 `std::mutex`、`std::promise` 等也可通过这种短超时轮询或相应可中断等待函数来实现中断。

#### 9.2.6 处理中断

- **异常机制**：线程收到中断后会在下一个断点处抛出 `thread_interrupted` 异常，此时应使用 `try/catch` 来捕获并处理它。
- **避免程序终止**：如果中断异常未被捕获就溢出到线程函数之外，根据 C++ 规则程序会调用 `std::terminate()` 终止整个程序。因此，在使用 `interruptible_thread` 时应保证在合适的位置捕获 `thread_interrupted`。例如，可在 `interruptible_thread` 的内部起一个 lambda，将用户提供的函数 `f()` 包裹在 `try`/`catch` 中：

```cpp
internal_thread = std::thread([f,&p] {
  p.set_value(&this_thread_interrupt_flag);
  try {
    f();
  } catch(thread_interrupted const&) {
    // 异常吞掉，允许线程干净退出
  }
});
```

#### 9.2.7 退出时中断后台任务

- **示例场景**：后台线程持续运行某些任务（如监视文件系统变化）直到程序退出。可将这些线程以 `interruptible_thread` 形式启动，并在退出时优雅地中断它们。

- **使用方式**：例如，创建几个后台线程放入 `std::vector<interruptible_thread>` 中，每个线程在循环中定期检查 `interruption_point()`，处理文件系统变化：

  ```cpp
  void background_thread(int disk_id) {
    while (true) {
      interruption_point();                 // 检查中断①
      fs_change fsc = get_fs_changes(disk_id);
      if (fsc.has_changes()) {
        update_index(fsc);                 // 处理变化
      }
    }
  }
  ```

  主线程启动这些后台任务后进入 GUI 事件循环直至用户退出。退出时，它调用每个后台线程的 `interrupt()` 请求中断，然后再调用 `join()` 等待所有线程退出：

  ```cpp
  for (auto& th : background_threads) {
    th.interrupt();   // 请求中断⑥
  }
  for (auto& th : background_threads) {
    th.join();        // 等待线程结束⑦
  }
  ```

  中断请求发出后，后台线程会在下一个调用 `interruption_point()` 的时候抛出异常并退出循环。主线程对每个线程调用 `join()` 是为了确保线程彻底停止后再退出程序。这样即使后台线程正忙于执行任务，主线程也能并行地触发它们响应中断并最终完成清理后退出，保证程序有序结束。

------


