---
title: pag资源管理策略
published: 2026-03-13
tags:
  - manager
  - resource
category: pag
---

## 1. 相关资源类型

### 1.1 `UniqueDomain`类

每个 `uniqueDomain` 实例拥有全局唯一的 `_uniqueID`，以及用于记录总引用计数和强引用计数的`_useCount`和`_strongCount`，具体结构如下：

```cpp
namespace tgfx {
static std::atomic_uint64_t DomainIDCount = {1};
class UniqueDomain {
 public:
  UniqueDomain() : _uniqueID(DomainIDCount++) {
  }
  ....
  void addReference(bool strong) {
      _useCount++;
      if (strong) {
        _strongCount++;
      }
  }

  void releaseReference(bool strong) {
      if (strong) {
        _strongCount--;
      }
      if (--_useCount <= 0) {
        delete this;
      }
  }

 private:
  uint64_t _uniqueID = 0;
  std::atomic_long _useCount = {0};
  std::atomic_long _strongCount = {0};
};
} 
```

### 1.2 **`ResourceKey` 类**

`ResourceKey`作为资源的唯一标识，为每个资源分配一个全局唯一的域对象（`uniqueDomain`）。

`ResourceKey`的各项操作语义都会对`uniqueDomain`对象进行相关的更新操作，记录正确的引用计数。

对于构造和拷贝构造函数，会对预增加引用计数。

对于赋值操作，会先释放原域对象的引用计数，然后增加当前域对象的引用计数。

对于移动构造与拷贝操作，则转移所有权，原对象置空。

对于析构操作，则释放引用计数，根据引用计数个数判断，可能触发域的销毁操作。

除此之外，它还提供`newWeak() / newStrong()`,`makeWeak() / makeStrong()`的接口，用于创建使用了新的域对象或是使用同一个域对象的`ResourceKey`。

`ResourceKey`具体的实现如下所示：

```cpp
class UniqueDomain;
class ResourceKey {
 public:
  static ResourceKey NewWeak();
    
  static ResourceKey NewStrong();
    
  ResourceKey() = default;

  ResourceKey(const ResourceKey& key);

  ResourceKey(ResourceKey&& key) noexcept;

  virtual ~ResourceKey();

  ResourceKey makeStrong() const;

  ResourceKey makeWeak() const;

  ResourceKey& operator=(const ResourceKey& key);

  ResourceKey& operator=(ResourceKey&& key) noexcept;
  ....
 private:
  UniqueDomain* uniqueDomain = nullptr;
  bool strong = false;

  ResourceKey(UniqueDomain* block, bool strong);
};

ResourceKey ResourceKey::NewWeak() {
  return {new UniqueDomain(), false};
}

ResourceKey ResourceKey::NewStrong() {
  return {new UniqueDomain(), true};
}

ResourceKey::ResourceKey(UniqueDomain* block, bool strong) : uniqueDomain(block), strong(strong) {
  DEBUG_ASSERT(uniqueDomain != nullptr);
  uniqueDomain->addReference(strong);
}

ResourceKey::ResourceKey(const ResourceKey& key)
    : uniqueDomain(key.uniqueDomain), strong(key.strong) {
  if (uniqueDomain != nullptr) {
    uniqueDomain->addReference(strong);
  }
}

ResourceKey::ResourceKey(ResourceKey&& key) noexcept
    : uniqueDomain(key.uniqueDomain), strong(key.strong) {
  key.uniqueDomain = nullptr;
}

ResourceKey::~ResourceKey() {
  if (uniqueDomain != nullptr) {
    uniqueDomain->releaseReference(strong);
  }
}

uint64_t ResourceKey::domain() const {
  return uniqueDomain != nullptr ? uniqueDomain->uniqueID() : 0;
}

ResourceKey ResourceKey::makeStrong() const {
  return {uniqueDomain, true};
}

ResourceKey ResourceKey::makeWeak() const {
  return {uniqueDomain, false};
}

long ResourceKey::useCount() const {
  return uniqueDomain != nullptr ? uniqueDomain->useCount() : 0;
}

long ResourceKey::strongCount() const {
  return uniqueDomain != nullptr ? uniqueDomain->strongCount() : 0;
}

ResourceKey& ResourceKey::operator=(const ResourceKey& key) {
  if (this == &key) {
    return *this;
  }
  if (uniqueDomain != nullptr) {
    uniqueDomain->releaseReference(strong);
  }
  uniqueDomain = key.uniqueDomain;
  strong = key.strong;
  if (uniqueDomain != nullptr) {
    uniqueDomain->addReference(strong);
  }
  return *this;
}

ResourceKey& ResourceKey::operator=(ResourceKey&& key) noexcept {
  if (this == &key) {
    return *this;
  }
  if (uniqueDomain != nullptr) {
    uniqueDomain->releaseReference(strong);
  }
  uniqueDomain = key.uniqueDomain;
  strong = key.strong;
  key.uniqueDomain = nullptr;
  return *this;
}
```



### 1.3 **`BytesKey` 类**

`BytesKey`类用于作为哈希表的键而实现，它能够将任意数据序列（整数、指针、浮点数）转换为可哈希的无符号整数类型。它可以在资源管理中用于标识资源的配置，如相同配置的纹理会拥有相同的`BytesKey`值。

> 为了能将`BytesKey`类型能够作为哈希表的键，它还自定义了一个哈希函数对象，用于迭代所有无符号整数类型的元素并进行运算，得到对应的哈希值。

`BytesKey`的主要结构如下：

```cpp
namespace tgfx {
class BytesKey {
 public:
  /**
   * Returns true if this key is valid.
   */
  bool isValid() const {
    return !values.empty();
  }

  /**
   * Writes an uint32 value into the key.
   */
  void write(uint32_t value);

  /**
   * Writes a pointer value into the key.
   */
  void write(const void* value);

  /**
   * Writes a uint32 value into the key.
   */
  void write(const uint8_t value[4]);

  /**
   * Writes a float value into the key.
   */
  void write(float value);

  friend bool operator==(const BytesKey& a, const BytesKey& b) {
    return a.values == b.values;
  }

  bool operator<(const BytesKey& key) const {
    return values < key.values;
  }

 private:
  std::vector<uint32_t> values = {}; // 存储所有写入数据的32位整型表示

  friend struct BytesKeyHasher;
};

/**
 * The hasher for BytesKey.
 */
struct BytesKeyHasher {
  size_t operator()(const BytesKey& key) const;
};

template <typename T>
using BytesKeyMap = std::unordered_map<BytesKey, T, BytesKeyHasher>;
} 
```

`values`为`BytesKey`的数据容器，统一用`uint32_t`类型存储，确保能转换为哈希值。

在进行数据写入时，主要依赖与各种重载的`write()`接口，其能够将不同类型数据按无符号整型进行拆解并存入 `values`。

对于指针类型，浮点类型或是数组类型的重载接口实现，它们都利用了union联合体的特性，将浮点或数组重新解释为了`uint32_t`类型，而指针会根据当前系统下的指针类型大小来将其拆分为1-2个32位值。相关实现如下：

```cpp
union DataConverter {
  float floatValue;
  uint8_t bytes[4];
  uint32_t uintValue;
};

union PointerConverter {
  const void* pointer;
  uint32_t uintValues[2];
};

void BytesKey::write(const void* value) {
  PointerConverter converter = {};
  converter.pointer = value;
  values.push_back(converter.uintValues[0]);
  static size_t size = sizeof(intptr_t);
  if (size > 4) {
    values.push_back(converter.uintValues[1]);
  }
}

void BytesKey::write(const uint8_t value[4]) {
  DataConverter converter = {};
  memcpy(converter.bytes, value, 4);
  values.push_back(converter.uintValue);
}

void BytesKey::write(float value) {
  DataConverter converter = {};
  converter.floatValue = value;
  values.push_back(converter.uintValue);
}
```



### 1.4 **`Resource` 类**

`Resource` 类型是pag中的GPU资源基类，它用于管理GPU资源的生命周期，并提供了往资源缓存中增删改查对应资源的接口，以及资源回收利用的能力。

`Resource` 类中存在两个Key值：`ResourceKey `和 `BytesKey`，`ResourceKey`用于提供资源的唯一性标识，同时拥有强/弱引用控制。`BytesKey`用于提供资源复用标识，控制资源的回收利用。

1. **`Resource` 与`ResourceKey`的关系**

`ResourceKey` 的使用有三条规则：

- 同一时刻只有一个`Resource`可以拥有一个给定的 `ResourceKey`。

- 一个`Resource`同一时刻最多只能拥有一个 `ResourceKey`。

- 与回收键不同，对同一个 `ResourceKey` 的多个请求将返回同一个资源，即使该资源已经拥有引用。

**`ResourceKey` 优先于回收键。**当`Resource` 拥有有效的 `ResourceKey` 时，无法通过其回收键访问。如果 `ResourceKey` 被移除或不再拥有任何外部引用，则可以将其变为可回收状态。

`Resource` 类中提供了两个接口与`ResourceKey` 进行关联：

`assignResourceKey()`，通过 `ResourceCache` 注册唯一键。

`removeResourceKey()`：解绑唯一键，资源可能降级为可复用状态。

2. **`Resource` 与`BytesKey`的关系**

关于回收键，有三条重要规则：
- 多个`Resource`可以共享同一个回收键。因此，分配了相同回收键的`Resource`在使用它们的代码之间应该可以互换。

- 一个`Resource`最多只能有一个回收键，该键由`Resource`本身在创建资源时设置。

- 当一个回收`Resource`被引用时，直到所有引用都被释放后，它才会从缓存中返回以供后续缓存请求使用。

3. **`Resource` 的主要结构**

```cpp
class Resource {
 public:

  //添加资源到缓存
  template <class T>
  static std::shared_ptr<T> AddToCache(Context* context, T* resource,
                                       const BytesKey& recycleKey = {}) {
    return std::static_pointer_cast<T>(context->resourceCache()->addResource(resource, recycleKey));
  }

  //根据resourceKey获取资源
  template <class T>
  static std::shared_ptr<T> Get(Context* context, const ResourceKey& resourceKey) {
    return std::static_pointer_cast<T>(context->resourceCache()->getResource(resourceKey));
  }

  // 根据recycleKey查找是否有可回收资源
  template <class T>
  static std::shared_ptr<T> FindRecycled(Context* context, const BytesKey& recycleKey) {
    return std::static_pointer_cast<T>(context->resourceCache()->findRecycledResource(recycleKey));
  }

  virtual ~Resource() = default;

  const BytesKey getRecycleKey() const {
    return recycleKey;
  }

  const ResourceKey& getResourceKey() const {
    return resourceKey;
  }

  void assignResourceKey(const ResourceKey& newKey);

  void removeResourceKey();

 protected:
  Context* context = nullptr;

  virtual void onReleaseGPU() = 0;

 private:
  std::shared_ptr<Resource> reference;
  BytesKey recycleKey = {};
  ResourceKey resourceKey = {};
  std::list<Resource*>* cachedList = nullptr;
  std::list<Resource*>::iterator cachedPosition;
  int64_t lastUsedTime = 0;

  virtual bool isPurgeable() const {
    return reference.use_count() <= 1 && resourceKey.strongCount() == 0;
  }

  bool hasExternalReferences() const {
    return resourceKey.useCount() > 1;
  }

  void release(bool releaseGPU);

  friend class ResourceCache;
};
```

### 1.5 `ResourceCache`

`ResourceCache` 是 GPU 资源管理的核心类，负责资源的生命周期管理、缓存策略和键关联机制。

`ResourceCache` 通过`ResourceKey`，确保了资源的唯一性，以及通过`BytesKey`复用相同配置的资源，并实现了LRU 缓存淘汰策略，限制 GPU 内存使用，按照资源生存时间或当前GPU内存占用大小自动释放未使用资源。

1. **主要的成员变量**

| 变量                    | 类型                                 |                     作用                     |
| :---------------------- | :----------------------------------- | :------------------------------------------: |
| `nonpurgeableResources` | `list<Resource*>**`**                |    不可清理资源，有外部引用或强引用的资源    |
| `purgeableResources`    | `list<Resource*>`                    | 可清理资源，无外部引用，等待复用或释放的资源 |
| `recycleKeyMap`         | `BytesKeyMap<vector<Resource*>>`     |  复用键到资源的映射（支持多个同配置的资源）  |
| `resourceKeyMap`        | `unordered_map<uint64_t, Resource*>` |       唯一键到资源的映射，一一对应关系       |
| `totalBytes`            | `size_t`                             |          当前缓存占用的总 GPU 内存           |
| `purgeableBytes`        | `size_t`                             |             可清理资源占用的内存             |
| `maxBytes`              | `size_t`                             |            缓存上限（默认 96MB）             |

2. **主要的接口实现**

**1. 资源添加与检索**

- 添加资源到缓存

```cpp
std::shared_ptr<Resource> ResourceCache::addResource(Resource* resource,
                                                     const BytesKey& recycleKey) {
  resource->context = context;
  resource->recycleKey = recycleKey;
  if (resource->recycleKey.isValid()) {
    recycleKeyMap[resource->recycleKey].push_back(resource);
  }
  totalBytes += resource->memoryUsage();
  auto result = std::shared_ptr<Resource>(resource);
  //防止外部引用归零时立即销毁
  result->reference = result;
  AddToList(nonpurgeableResources, resource);
  return result;
}
```

上述主要是设置了资源的上下文和复用键，并缓存资源到可回收表中，更新总内存占用，并创建资源的自引用，防止外部引用归零时立即销毁。

- 通过复用键查找可回收资源

```cpp
std::shared_ptr<Resource> ResourceCache::findRecycledResource(const BytesKey& recycleKey) {
  auto result = recycleKeyMap.find(recycleKey);
  if (result == recycleKeyMap.end()) {
    return nullptr;
  }
  auto& list = result->second;
  size_t index = 0;
  bool found = false;
  for (auto& resource : list) {
    if (resource->isPurgeable() && !resource->hasExternalReferences()) {
      found = true;
      break;
    }
    index++;
  }
  if (!found) {
    return nullptr;
  }
  auto resource = list[index];
  return refResource(resource);
}
```

迭代对应的可回收表中的资源并进行筛选，资源必须是可回收状态且没有外部引用，若找到符合条件的资源，则重新添加回`nonpurgeableResources`表中并返回。

- 通过唯一键获取资源

```cpp
std::shared_ptr<Resource> ResourceCache::getResource(const ResourceKey& resourceKey) {
  auto resource = getUniqueResource(resourceKey);
  if (resource == nullptr) {
    return nullptr;
  }
  return refResource(resource);
}

Resource* ResourceCache::getUniqueResource(const ResourceKey& resourceKey) {
  if (resourceKey.empty()) {
    return nullptr;
  }
  auto result = resourceKeyMap.find(resourceKey.domain());
  if (result == resourceKeyMap.end()) {
    return nullptr;
  }
  auto resource = result->second;
  if (!resource->hasExternalReferences()) {
    resourceKeyMap.erase(result);
    resource->resourceKey = {};
    return nullptr;
  }
  return resource;
}
```

若通过映射查找到的资源仍未释放，则返回。

- 更新资源的唯一键

**2. 键管理**

- 更新资源的唯一键

```cpp
void ResourceCache::changeResourceKey(Resource* resource, const ResourceKey& resourceKey) {
  auto result = resourceKeyMap.find(resourceKey.domain());
  if (result != resourceKeyMap.end()) {
    result->second->removeResourceKey();
  }
  if (!resource->resourceKey.empty()) {
    resourceKeyMap.erase(resource->resourceKey.domain());
  }
  resource->resourceKey = resourceKey.makeWeak();
  resourceKeyMap[resourceKey.domain()] = resource;
}
```

移除旧键对应的Key，新的Key转为弱引用 (`makeWeak()`)，更新 `resourceKeyMap` 映射并更新到资源的 `resourceKey` 变量中。

- 解除资源与唯一键的绑定

```cpp
void ResourceCache::removeResourceKey(Resource* resource) {
  resourceKeyMap.erase(resource->resourceKey.domain());
  resource->resourceKey = {};
}
```

**3. 缓存清理机制**

- 清理指定时间前未使用的资源

  ```cpp
  //purgeTime：时间截点，使用pag内部的Clock::Now()获取
  //recycledResourceOnly：是否保留有外部弱引用的资源
  void ResourceCache::purgeNotUsedSince(int64_t purgeTime, bool recycledResourceOnly) {
    purgeResourcesByLRU(recycledResourceOnly,
                        [&](Resource* resource) { return resource->lastUsedTime >= purgeTime; });
  }
  ```

- 清理缓存直到内存≤指定上限

```cpp
bool ResourceCache::purgeUntilMemoryTo(size_t bytesLimit, bool recycledResourceOnly) {
  purgeResourcesByLRU(recycledResourceOnly, [&](Resource*) { return totalBytes <= bytesLimit; });
  return totalBytes <= bytesLimit;
}
```

具体的底层实现：

```cpp
void ResourceCache::purgeResourcesByLRU(bool recycledResourceOnly,
                                        const std::function<bool(Resource*)>& satisfied) {
  //更新可清理的资源
  processUnreferencedResources();
  auto item = purgeableResources.begin();
  while (item != purgeableResources.end()) {
    auto* resource = *item;
    //满足条件则退出
    if (satisfied(resource)) {
      break;
    }
    //recycledResourceOnly为true时，能够保护有外部弱引用的资源
    if (!recycledResourceOnly || !resource->hasExternalReferences()) {
      //释放对应的GPU资源
      item = purgeableResources.erase(item);
      purgeableBytes -= resource->memoryUsage();
      removeResource(resource);
    } else {
      item++;
    }
  }
}

void ResourceCache::processUnreferencedResources() {
  std::vector<Resource*> needToPurge = {};
  for (auto& resource : nonpurgeableResources) {
    //判断是否可回收
    if (resource->isPurgeable()) {
      needToPurge.push_back(resource);
    }
  }
  if (needToPurge.empty()) {
    return;
  }
  for (auto& resource : needToPurge) {
    RemoveFromList(nonpurgeableResources, resource);
    //若存在复用键则存入可回收表中，否则直接释放
    if (resource->recycleKey.isValid()) {
      AddToList(purgeableResources, resource);
      purgeableBytes += resource->memoryUsage();
      resource->lastUsedTime = Clock::Now();
    } else {
      removeResource(resource);
    }
  }
}
```

## 2. pag内部实际应用场景

### 2.1YUV纹理创建流程

在pag中，纹理资源的创建通常会通过封装一个纹理创建任务对象，以此来延迟纹理资源的生成，下面以YUV纹理资源的创建为例，来分析pag资源管理的实际应用方式。

当利用YUV数据生成一个Image对象时，会调用如下接口:

```cpp
std::shared_ptr<Image> Image::MakeI420(std::shared_ptr<YUVData> yuvData, YUVColorSpace colorSpace) {
  auto buffer = ImageBuffer::MakeI420(std::move(yuvData), colorSpace);
  return MakeFrom(std::move(buffer));
}

std::shared_ptr<ImageBuffer> ImageBuffer::MakeI420(std::shared_ptr<YUVData> yuvData,
                                                   YUVColorSpace colorSpace) {
  if (yuvData == nullptr || yuvData->planeCount() != YUVData::I420_PLANE_COUNT) {
    return nullptr;
  }
  return std::make_shared<RasterYUVBuffer>(std::move(yuvData), YUVPixelFormat::I420, colorSpace);
}

std::shared_ptr<ImageSource> ImageSource::MakeFrom(std::shared_ptr<ImageBuffer> buffer) {
  if (buffer == nullptr) {
    return nullptr;
  }
  auto resourceKey = ResourceKey::NewWeak();
  auto source =
      std::shared_ptr<BufferSource>(new BufferSource(std::move(resourceKey), std::move(buffer)));
  source->weakThis = source;
  return source;
}
```

通过上述代码，`Image`内部会存储着一个`RasterYUVBuffer`对象，然后利用该对象创建了一个`BufferSource`资源，并且拥有一个通过`ResourceKey::NewWeak()`接口生成的`ResourceKey`，表明这个`ImageSource`对当前这个YUV资源持有**弱引用**。、

在后续的绘制命令构建过程中，要使用到该Image对象作为输入时，会调用`asFragmentProcessor`接口，其最后会生成一个代理纹理对象，并创建一个纹理创建的任务对象，具体如下所示:

```cpp
std::unique_ptr<FragmentProcessor> Image::asFragmentProcessor(
    Context* context, uint32_t renderFlags, TileMode tileModeX, TileMode tileModeY,
    const SamplingOptions& sampling, const Matrix* localMatrix) {
  return TiledTextureEffect::Make(source->lockTextureProxy(context, renderFlags), tileModeX,
                                  tileModeY, sampling, localMatrix);
}

std::shared_ptr<TextureProxy> BufferSource::onMakeTextureProxy(Context* context,
                                                               uint32_t renderFlags) const {
  return context->proxyProvider()->createTextureProxy(resourceKey, imageBuffer, mipMapped,
                                                      renderFlags);
}

std::shared_ptr<TextureProxy> ProxyProvider::createTextureProxy(
    const ResourceKey& resourceKey, std::shared_ptr<ImageBuffer> imageBuffer, bool mipMapped,
    uint32_t renderFlags) {
  auto decoder = ImageDecoder::Wrap(std::move(imageBuffer));
  return createTextureProxy(resourceKey, std::move(decoder), mipMapped, renderFlags);
}

std::shared_ptr<TextureProxy> ProxyProvider::createTextureProxy(
    const ResourceKey& resourceKey, std::shared_ptr<ImageDecoder> decoder, bool mipMapped,
    uint32_t renderFlags) {
  auto proxy = findTextureProxy(resourceKey);
  if (proxy != nullptr) {
    return proxy;
  }
  auto strongKey = GetStrongKey(resourceKey, renderFlags);
  auto task = TextureCreateTask::MakeFrom(strongKey, decoder, mipMapped);
  if (task == nullptr) {
    return nullptr;
  }
  context->drawingManager()->addResourceTask(std::move(task));
  proxy = std::shared_ptr<TextureProxy>(
      new TextureProxy(decoder->width(), decoder->height(), mipMapped, decoder->isAlphaOnly()));
  addResourceProxy(proxy, strongKey, resourceKey.domain());
  return proxy;
}

ResourceKey ProxyProvider::GetStrongKey(const ResourceKey& resourceKey, uint32_t renderFlags) {
  if (resourceKey.empty() || renderFlags & RenderFlags::DisableCache) {
    // Disable cache, generate a temporary ResourceKey exclusively for proxy usage.
    return ResourceKey::NewStrong();
  }
  return resourceKey.makeStrong();
}
```

可以看到，这里创建的`strongKey`，是根据`ImageSource`对象中的`resourceKey`调用`makeStrong`接口得到的，这个`resourceKey`指向了这份YUV资源，而这里使用`strongKey`,表明这个`TextureCreateTask`对象对这份资源持有**强引用**（毕竟要生成对应纹理，其资源一定要存在）。

上述代码还可以知道其通过`addResourceTask`将任务放到了资源任务队列中，当执行`flush()`相关操作后，资源任务列表中的任务将会执行，并迭代调用execute接口，如下所示：

```cpp
bool ResourceTask::execute(Context* context) {
  if (resourceKey.strongCount() <= 1) {
    // Skip the resource creation if there is no proxy is referencing it.
    return false;
  }
  auto resource = onMakeResource(context);
  if (resource == nullptr) {
    return false;
  }
  resource->assignResourceKey(resourceKey);
  return true;
}

std::shared_ptr<Resource> onMakeResource(Context* context) override {
    if (decoder == nullptr) {
        return nullptr;
    }
    auto imageBuffer = decoder->decode();
    if (imageBuffer == nullptr) {
        LOGE("ImageDecoderTask::onMakeResource() Failed to decode the image!");
        return nullptr;
    }
    auto texture = Texture::MakeFrom(context, imageBuffer, mipMapped);
    if (texture == nullptr) {
        LOGE("ImageDecoderTask::onMakeResource() Failed to create the texture!");
    } else {
        // Free the decoded image buffer immediately to reduce memory pressure.
        decoder = nullptr;
    }
    return texture;
}

std::shared_ptr<Texture> Texture::MakeFrom(Context* context,
                                           std::shared_ptr<ImageBuffer> imageBuffer,
                                           bool mipMapped) {
  if (context == nullptr || imageBuffer == nullptr) {
    return nullptr;
  }
  return imageBuffer->onMakeTexture(context, mipMapped);
}

std::shared_ptr<Texture> RasterYUVBuffer::onMakeTexture(Context* context, bool) const {
  if (format == YUVPixelFormat::NV12) {
    return YUVTexture::MakeNV12(context, data.get(), colorSpace);
  }
  return YUVTexture::MakeI420(context, data.get(), colorSpace);
}

std::shared_ptr<Texture> Texture::MakeI420(Context* context, const YUVData* yuvData,
                                           YUVColorSpace colorSpace) {
  if (context == nullptr || yuvData == nullptr ||
      yuvData->planeCount() != YUVData::I420_PLANE_COUNT) {
    return nullptr;
  }
  PixelFormat yuvFormats[YUVData::I420_PLANE_COUNT] = {PixelFormat::GRAY_8, PixelFormat::GRAY_8,
                                                       PixelFormat::GRAY_8};
  BytesKey recycleKey = {};
  ComputeRecycleKey(&recycleKey, yuvData->width(), yuvData->height(), YUVPixelFormat::I420);
  auto texture = Resource::FindRecycled<YUVTexture>(context, recycleKey);
  if (texture == nullptr) {
    auto texturePlanes = MakeTexturePlanes(context, yuvData, yuvFormats);
    if (texturePlanes.empty()) {
      return nullptr;
    }
    auto yuvTexture =
        new YUVTexture(yuvData->width(), yuvData->height(), YUVPixelFormat::I420, colorSpace);
    yuvTexture->samplers = std::move(texturePlanes);
    texture =
        std::static_pointer_cast<YUVTexture>(Resource::AddToCache(context, yuvTexture, recycleKey));
  }
  SubmitYUVTexture(context, yuvData, &texture->samplers);
  return texture;
}
```

从上述接口调用的堆栈可以看到，最终会调用到最开是创建的`RasterYUVBuffer`对象的`onMakeTexture`接口，其会调用到最终的`MakeI420`接口生成GPU纹理。

观察`MakeI420`中的代码，会发现它会先基于当前纹理资源的配置，即其宽，高和类型，来计算出一个`BytesKey`，并调用`FindRecycled`来判断是否已存在相同配置的空闲资源，若存在则直接返回，否则走正常的纹理生成流程，然后调用`AddToCache`接口，为这个YUV纹理资源添加一个可回收Key，并存储到缓冲中，表明该资源可以复用。

在`execute`接口的最后，调用`assignResourceKey`接口，将该纹理资源与对应的资源Key关联起来，构建一一对应关系并存储到缓冲中。

### 2.2 内存占用测试流程

在pag每帧渲染的最后，都会调用`detachFromContext`接口来断开当前上下文，其内部就执行了内存占用测试的工作。

```cpp
void RenderCache::detachFromContext() {
  if (!isDrawingFrame) {
    context = nullptr;
    return;
  }
  prepareNextFrame();
  recordPerformance();
  clearExpiredSequences();
  clearExpiredDecodedImages();
  clearExpiredSnapshots();
  if (!timestamps.empty()) {
    // Always purge recycled resources that haven't been used in 1 frame.
    context->purgeResourcesNotUsedSince(timestamps.back(), true);
  }
  if (context->memoryUsage() + graphicsMemory > PURGEABLE_GRAPHICS_MEMORY &&
      timestamps.size() == PURGEABLE_EXPIRED_FRAME) {
    // Purge all types of resources that haven't been used in 10 frames when the total memory usage
    // is over 20M.
    context->purgeResourcesNotUsedSince(timestamps.front(), false);
  }
  timestamps.push(std::chrono::steady_clock::now());
  while (timestamps.size() > PURGEABLE_EXPIRED_FRAME) {
    timestamps.pop();
  }
  context = nullptr;
}
```

可以看到，pag会始终清除 1 帧内未使用的回收资源，并且当总内存使用量超过 20M 时，其会清除 10 帧内未使用的所有类型的资源。





