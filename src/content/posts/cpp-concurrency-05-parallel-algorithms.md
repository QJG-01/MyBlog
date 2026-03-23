---
title: C++多线程与并发（5/5）并行算法
published: 2026-03-16T22:52:00+08:00
tags:
  - C++
  - 并行算法
  - 执行策略
  - 性能优化
  - 并发
category: C++并发
---

## 10 并行算法

### 10.1 并行化标准库算法

C++17为标准库添加并行算法。是对之前已存在的一些标准算法的重载，例如：`std::find`，`std::transform`和`std::reduce`。并行版本的签名除了和单线程版本的函数签名相同之外，在参数列表的中新添加了一个参数(第一个参数)——指定**执行策略**。

- 语法示例：
  ```cpp
  std::sort(std::execution::par, my_data.begin(), my_data.end());
  ```

- 并行算法可能增加总工作量但通过并行加速执行，且提供了比手动线程管理更简洁的并行编程接口

### 10.2 执行策略

三个标准执行策略：

* `std::execution::sequenced_policy`
* `std::execution::parallel_policy`
* `std::execution::parallel_unsequenced_policy`

这些类都定义在`<execution>`头文件中。这个头文件中也定义了三个相关的策略对象可以传递到算法中：

* `std::execution::seq`
* `std::execution::par`
* `std::execution::par_unseq`

#### 10.2.1 使用执行策略的影响
执行策略影响算法的三个方面：
1. **算法复杂度**：
   - 并行版本可能执行更多操作（任务划分/调度开销），目标是通过并行化降低总运行时间
2. **异常行为**：
   - 无策略版本：传播异常
   - 带策略版本：未捕获异常时调用`std::terminate`
3. **算法执行的位置和时间**：
   - 指定操作执行的代理（“普通”线程、向量指令、`GPU`线程等）
   - 对算法步骤进行执行时的约束和安排，控制操作间的顺序约束

#### 10.2.2 `std::execution::sequenced_policy`
- **策略对象**：`std::execution::seq`
- **特点**：
  - 在调用线程上顺序执行
  - 操作间不允许交错
  - 执行顺序未指定（可能与原始顺序不同）
- **要求**：
  - 允许同步机制
  - 不可依赖操作顺序

#### 10.2.3 `std::execution::parallel_policy`
- **策略对象**：`std::execution::par`
- **特点**：
  - 多线程并行执行
  - 同一线程上的操作顺序执行
  - 线程间顺序未指定
- **要求**：
  - 迭代器/值/可调用对象必须无数据竞争
  - 禁止依赖其他线程的操作

#### 10.2.4 `std::execution::parallel_unsequenced_policy`
- **策略对象**：`std::execution::par_unseq`
- **特点**：
  - 最大并行化（线程/向量指令）
  - 操作可交错执行和线程迁移
- **要求**：
  - **禁止任何同步机制**
  - 操作必须完全独立

### 10.3 C++标准库中的并行算法

标准库中的大多数被执行策略重载的算法都在`<algorithm>`和`<numeric>`头文件中。其参数变化跟原版相比的变化如下：

```cpp
// 原始版本
template<class RandomAccessIterator>
void sort(RandomAccessIterator first, RandomAccessIterator last);

// 并行版本
template<class ExecutionPolicy, class RandomAccessIterator>
void sort(ExecutionPolicy&& exec, 
          RandomAccessIterator first, 
          RandomAccessIterator last);
```

**执行策略算法的迭代器要求**：

- 如果“普通”算法允许输入迭代器或输出迭代器，那执行策略的重载则需要前向迭代器。因为输入迭代器是单向迭代的，只能访问当前元素，而输出迭代器只能写入当前元素，但是并行算法需要多路径访问和迭代器复制能力

**`std::execution::par`和`std::execution::par_unseq`对比示例**：

```cpp
// 类内部同步 - 仅适用par
class X{
  mutable std::mutex m;
  int data;
public:
  X():data(0){}
  int get_value() const{
    std::lock_guard guard(m);
    return data;
  }
  void increment(){
    std::lock_guard guard(m);
    ++data;
  }
};
void increment_all(std::vector<X>& v){
  std::for_each(std::execution::par,v.begin(),v.end(),
    [](X& x){
    x.increment();
    });
}

//外部同步 - 适用par_unseq
class ProtectedX {
    std::mutex m;
    std::vector<X> v;
public:
    void increment_all() {
        std::lock_guard guard(m);  // 外部同步
        std::for_each(std::execution::par_unseq, 
                      v.begin(), v.end(),
                      [](X& x){ x.increment(); });
    }
};
```

**现实场景案例：**分析数百万条网站日志，并统计每页访问次数

- 使用`transform_reduce`接口（变换-规约）统计页面访问

> `T transform_reduce(`
>   `ForwardIt first,  // 1) 输入序列的起始迭代器`
>   `ForwardIt last,   // 2) 输入序列的结束迭代器`
>   `T init,           // 3) 规约时的初始值`
>   `BinaryOp  binary_op,  // 4) 规约操作：T op(T a, T b)`
>   `UnaryOp   unary_op    // 5) 变换操作：U op(*it)`
> `);`
>
> 接口含义：先获取初始累加值`init`，然后每个元素都做变换操作得到中间值，把所有中间值都做规约处理，得到最终的规约结果T并返回

```cpp
#include <vector>
#include <string>
#include <unordered_map>
#include <numeric>

struct log_info {
  std::string page;
  time_t visit_time;
  std::string browser;
  // any other fields
};

extern log_info parse_log_line(std::string const &line); //变换函数，从日志条目中提取相关信息
using visit_map_type= std::unordered_map<std::string, unsigned long long>;


//规约函数要求：需要组合两个log_info结构体来生成一个映射，一个log_info结构体和一个映射(无论是哪种方式)，或两个映射
struct combine_visits {
    visit_map_type
    operator()(visit_map_type lhs, visit_map_type rhs) const { // 3
      if(lhs.size() < rhs.size())
        std::swap(lhs, rhs);
      for(auto const &entry : rhs) {
        lhs[entry.first]+= entry.second;
      }
      return lhs;
    }
    visit_map_type operator()(log_info log,visit_map_type map) const{ // 4
      ++map[log.page];
      return map;
    }
    visit_map_type operator()(visit_map_type map,log_info log) const{ // 5
      ++map[log.page];
      return map;
    }
    visit_map_type operator()(log_info log1,log_info log2) const{ // 6
      visit_map_type map;
      ++map[log1.page];
      ++map[log2.page];
      return map;
    }
};

visit_map_type count_visits_per_page(std::vector<std::string> const &log_lines) {

  return std::transform_reduce( // 2
    std::execution::par, log_lines.begin(), log_lines.end(),
    visit_map_type(), combine_visits(), parse_log_line);
}
```

------


