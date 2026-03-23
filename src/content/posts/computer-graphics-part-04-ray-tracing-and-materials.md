---
title: 计算机图形学（4/6）光线追踪与材质外观
published: 2026-03-16T23:53:00+08:00
tags:
  - 图形学
  - 光线追踪
  - BRDF
  - 材质
  - 蒙特卡洛
category: 图形学
---

# 九.光线追踪

​	**什么是光线追踪？**

光线跟踪（也叫ray tracing或者光束投射法)。和光栅化类似，**它是一个在二维(2D)屏幕上呈现三维(3D)图像的方法。**

​	**为什么需要光线追踪？**

那有了光栅化这一方法，为什么还需要光线追踪这种方法呢？那是因为光栅化过程中使用的**Blinn-Phong这种局部模型无法处理全局效果。**

举个例子：

![img](https://pic1.zhimg.com/v2-ab9a9f3c8a5c30021b48a4e83dc7ac08_b.jpg)

如上图中房屋顶部的所接受到的光为例，若使用**光栅化即Blinn-Phong模型，它只考虑直接光源**，但实际上还有来自窗外的光源照射到地板，再发生反射照射到了房屋顶部的光，而这部分光是局部光照模型没有考虑到的，而**光线追踪正是为了解决这种问题所提出的一种考虑全局效果的光照模型**。



**光线追踪与光栅化的区别：**

光线追踪呈现的图像更加准确，但是处理起来非常慢。光栅化反之。

光栅化是实时(real-time)的，而光线追踪是离线(offline)的。



**对光线的假设：**

**1 光线一定沿着直线传播**(这种假设实际是错误的)

**2 光线之间无法碰撞**(这种假设实际上也是错误的)

**3 光线路径可逆，即从A发出的到B的光线，一定也可以从B发出到A（中途可发生反射和折射）**

通过光线路径可逆这一假设，那么对于进入到人眼的光，也都可以从人眼发出光按照原路反方向返回，那么**利用这种模拟从人眼发射光线的方法不就可以还原出所有的光路了吗？**

没错，这就是**光线追踪的核心想法**，从光源出发难以模拟那就反着从摄像机发射光线模拟出所有的光路。



## 9.1Whitted-Style光线追踪原理 

接下来，就开始介绍一下**Whitted-Style光线追踪的原理**实现：

1.**Ray Casting**

从人眼或摄像机向近投影平面上的每一个像素点发射一条光线，判断与场景物体的交点，示意图如下：

![preview](https://pic4.zhimg.com/v2-a876207f283f2ef06e03e3585befb4eb_r.jpg)

当然一条光线自然可能会与不止一个物体相交，但是考虑遮挡关系，只去找最近的交点(上图中的closest scene)。然后再从光源位置向这个交点位置发射一条光线，通过判断这条光线能否抵达交点处，来判断交点处于光源之间是否在阴影之中。

![img](https://pic3.zhimg.com/v2-0c70788f0a6091959174fd9af9175c5a_b.jpg)

紧接着，因为我们能够知道物体任何一个点的法向量，现在又知道了摄像机方向和光源方向，那么自然可以利用Blinn-Phong模型对这个点进行**局部光照模型**计算，得到该像素的颜色，那么遍历所有近投影平面上的像素就能得到一张完整的图像。

但如果光线追踪仅仅是在第一步Ray Casting就停止的话，那么它的效果与光栅化是一样的，因此我们需要第二步，真正的考虑全局效果。

2.**Recursive (Whitted-Style) Ray Tracing**

 考虑第一步中所做的Ray Casting，该条光线与圆球物体相交，假设圆球是一个玻璃球，那么便会发生镜面反射，如图：

![img](https://pic1.zhimg.com/v2-bed9da2a342b5f0f0b00f4e0904ef7b4_b.jpg)

当然除了镜面反射之外，圆球也会发生折射，同时反射与折射出去的光线会可能与场景中的物体再次碰撞，发生第二次折射与反射：

![img](https://pic1.zhimg.com/v2-709229335ca6abab8d63fb39f2f32fc4_b.jpg)

那么根据**光线可逆原理**，除了最近的交点可以贡献光照到达眼睛以外，从该点反射或折射出去后再与物体相交的点，也可以贡献光照到达眼睛，那么实际上我们看到的这个最近交点所**具有的光**，应该是由**直接光照，反射光照，折射光照**这几种类型的光按照一定的**权重累加**起来得到的结果。

所以，除了第一步中计算的直接光照外，还要按照相同的方式计算出其它类型的光照。

如上图所示，对**全部光照类型产生的交点都先通过Shadow rays来判断是否位于阴影中，然后通过局部光照模型计算这些交点具有的光，然后按照光线能量权重累加起来,最终得到近投影平面上该像素点的颜色。**

这就是一个考虑全局效果的光照模型了，因为不仅仅考虑了直接光源的贡献，还考虑各种**折射与反射光线**的贡献。

> **对于Whitted-Style光线追踪，它并没有考虑漫反射光项，因此它仍然不是一个正确的全局光照模型。**

**以上就是光线追踪的整个过程了，还有额外几点要注意的 tips：**

1. 整体过程是一个递归的过程，因此需要一定的递归终止条件，比如说允许的最大反射或折射次数为10。
2. 光线在每次反射和折射之后都有能量损耗的，由系数决定，因此越往后的折射和反射光贡献的能量越小，这也是为什么在上文中提到根据光线能量权重求和。(例：e.g. 反射系数为0.7，那么第一次反射折损30%，第二次反射折损1-（70%x70%），依次类推。) 
3. 如果反射或折射光线没有碰撞到物体，一般直接返回一个背景色。

参考实现光线追踪的伪代码：

![img](https://pic1.zhimg.com/v2-2328e55dc058f6a0efaf606111f7253c_b.jpg)

## 9.2光线的表示方法

我们可以将每一条光线想象成一条射线，那么每一条光线都会由起点及方向这两个属性所固定，如下图所示：

![img](https://pic2.zhimg.com/v2-9699551121f7cdfae49e6f2a26b84fdd_b.jpg)

定义：起点 ![[公式]](https://www.zhihu.com/equation?tex=%5Cbold%7Bo%7D), 以及方向 ![[公式]](https://www.zhihu.com/equation?tex=%5Cbold%7Bd%7D)，自变量 t 代表时间，来表示光线行进的长度。

## 9.3光线与物体求交的方法

### 	9.3.1光线与隐式曲面求交的方法

以一个球体为例，二者表示方程如下：

![img](https://pic2.zhimg.com/v2-183e46b906027b4cfee2c599bbc5fce1_b.jpg)

对于一个球体来说，其表面上所有点 ![[公式]](https://www.zhihu.com/equation?tex=%5Cbold%7Bp%7D), 到圆心![[公式]](https://www.zhihu.com/equation?tex=%5Cbold%7Bc%7D)的距离是固定为 R 的， 也就得到了上述的球的隐式曲面方程。

**那么对于一个光线会在什么时候与球相交呢**？

![img](https://pic3.zhimg.com/v2-3a76d8351d2e00d66f14636a20084232_b.jpg)

当然是在一个点即满足光线方程，又满足球体方程的时候，即**当光线位于球体表面上**时。

所以可以计算如下，把 ![[公式]](https://www.zhihu.com/equation?tex=%5Cbold%7Bp%7D+%3D+%5Cbold%7Bo%7D%2Bt%5Cbold%7Bd%7D)代入球体方程，利用一元二次方程的解法即可得到参数 t 值：

![img](https://pic2.zhimg.com/v2-38b475f546c2f6095c27c6d0ded17b21_b.jpg)

> 对于求出来的t值要保证是一个实数，满足t>=0。

其实，对于所有其他隐式曲面过程都是类似的，只要将光线方程代入求解 t 即可，那么就有了如下定义：

![preview](https://pic4.zhimg.com/v2-f5e4c92fac8398d0213381dcd642a5f7_r.jpg)

### 9.3.2光线与显示曲面求交的方法

当然，真正在图形学中大量运用的其实是显示曲面，更具体来说就是由许许多多个三角形表示的几何形体，因此如何判断一条光线与显示曲面的交点，其实也就是计算光线与三角形面的交点。那么对于任意一个平面，可以用如下图中的式子表达：

![img](https://pic3.zhimg.com/v2-f14bec03e13441a5f4a2f8ae782fad12_b.jpg)

因为无法方便的直接计算出光线与三角形的交点，那么我们可以转换成求光线与隐式曲面交点的形式。

具体操作便是**将三角形所在的平面使用代数方程表示**（N表示法向量,决定了平面的形状。p'表示平面上一点，决定了平面所在的高度）

然后通过与隐式曲面求交点的方法，**得出光线与平面的交点**。有了这个交点，就可转换成**“求一个点是否在三角形内”**问题。

这样就可以判断出**光线与一个三角形是否有交点并且交点所在位置。**实际操作如下：

1.计算光线与平面交点：

![img](https://pic4.zhimg.com/v2-19c9f413932a7fa353f389236dc0a6bb_b.jpg)

得到参数 t 之后，自然可以计算出交点。然后将点的形式用重心坐标的形式表示，随后利用Moller Trumbore算法求解线性方程组，如下所示：

![img](https://pic4.zhimg.com/v2-1ff3e5ec392c8343b416880a7211fe4f_b.jpg)

> **若求出的重心坐标存在负数，说明在三角形外，若重心坐标都非负，说明在三角形内。**



## 9.4包围盒技术加速光线追踪

相比与光栅化中所使用的的Blinn-Phong模型，光线追踪显著了提升了图像质量，但随之而来的问题是**渲染速度过慢**。

速度慢的原因就是因为光线要判断与物体的交点，而最简单的方法是让每一条从像素点发出的光线对所有的三角形求交点，但是一条光线还会发生多次弹射，发生弹射后要再次判断与物体的交点。所以，这种方法**光线与物体求交的总次数=像素数量x三角形面数量x弹射次数**，复杂度会非常的高。

因此，我们需要一些方法来减少光线与物体求交次数，来加速光线追踪。

而我们要用到的就是**包围盒技术**。

### 9.4.1轴对齐包围盒(Axis-Aligned Bounding Box)

当有的光线显然不会与一个物体相交的时候，那么自然也没有必要去遍历该物体的所有三角形面，因此利用一个包围盒包住该物体，在与该物体的三角面计算求交之前**先判断光线是否与包围盒相交**，若光线与包围盒相交，那就可以继续对该物体的各个三角形面求交。倘若连包围盒都与光线没有交点的话，那么显然不会与物体的三角面有交点。

![img](https://pic3.zhimg.com/v2-ae9e82dc0e611dff7dc13863cb827aae_b.jpg)

而所谓的轴对齐包围盒，简称AABB也是一种类型的包围盒**(上图第二个包围盒所示)**，**由三对平面的交集构成**，只不过AABB的任意一对平面都与x-axis，y-axis或者z-axis垂直，所以称之为轴对齐包围盒,如下。

![img](https://pic2.zhimg.com/v2-b931f625919f53d3935bd947788d1e61_b.jpg)

之所以这么设置的原因是为了方便进行光线与包围盒的求交运算。

下面就将介绍**光线如何与包围盒求交**。

我们以只看包围盒的一个面为例，如下图所示。

![img](https://pic2.zhimg.com/v2-072502dde3c055e7e05d9468bc4baf19_b.jpg)

1. 求出光线与一对x平面的交点，将先进入的交点(偏小)记为 tmin, 后出去的交点(偏大)记为 tmax。
2. 计算出光线与y平面的两个交点同样记为另外一组tmin, tmax。

> 如果任意的 t < 0，那么这代表的是光线反向传播与对应平面的交点。

哪些点才是**真正与盒子的交点呢？**

我们需要知道两个定义:

**1.只有当光线进入了所有的平面才算是真正进入了盒子中**

**2.只要当光线离开了任意平面就算是真正离开了盒子**

所以对每对平面的tmin，tmax做如下运算:

![[公式]](https://www.zhihu.com/equation?tex=%5Cmathrm%7Bt%7D_%7B%5Ctext+%7Benter+%7D%7D%3D%5Cmax+%5Cleft%5C%7B%5Cmathrm%7Bt%7D_%7B%5Cmin+%7D%5Cright%5C%7D%2C+%5Cmathrm%7Bt%7D_%7B%5Ctext+%7Bexit+%7D%7D%3D%5Cmin+%5Cleft%5C%7B%5Cmathrm%7Bt%7D_%7B%5Cmax+%7D%5Cright%5C%7D)

其中![[公式]](https://www.zhihu.com/equation?tex=%5Cmathrm%7Bt%7D_%7B%5Ctext+%7Benter+%7D%7D)与 ![[公式]](https://www.zhihu.com/equation?tex=%5Cmathrm%7Bt%7D_%7B%5Ctext+%7Bexit+%7D%7D)分别对应了上述两点条件,如最右边图所示。

求出与![[公式]](https://www.zhihu.com/equation?tex=%5Cmathrm%7Bt%7D_%7B%5Ctext+%7Benter+%7D%7D)与 ![[公式]](https://www.zhihu.com/equation?tex=%5Cmathrm%7Bt%7D_%7B%5Ctext+%7Bexit+%7D%7D)之后，还不能判断光线与包围盒有交点。

只有当![[公式]](https://www.zhihu.com/equation?tex=%5Cmathrm%7Bt%7D_%7B%5Ctext+%7Benter+%7D%7D)< ![[公式]](https://www.zhihu.com/equation?tex=%5Cmathrm%7Bt%7D_%7B%5Ctext+%7Bexit+%7D%7D)&& ![[公式]](https://www.zhihu.com/equation?tex=%5Cmathrm%7Bt%7D_%7B%5Ctext+%7Bexit+%7D%7D)>=0 的时候，光线**所在直线**一定在盒子中待过一段时间，也必然存在交点。

当![[公式]](https://www.zhihu.com/equation?tex=%5Cmathrm%7Bt%7D_%7B%5Ctext+%7Benter+%7D%7D)< 0 && ![[公式]](https://www.zhihu.com/equation?tex=%5Cmathrm%7Bt%7D_%7B%5Ctext+%7Bexit+%7D%7D)>=0 时，说明光源位于包围盒内，光线与包围盒有交点。



前面已经提到过光线与平面的求交，这里自然可以直接套用，但可以看看AABB为我们求交所带来的计算效率的提升：

![preview](https://pic2.zhimg.com/v2-1792c09b93363538b55b664dec4c7949_r.jpg)

可以看到，对于求与AABB平面的交点，以x轴为例，当**t*d在x轴方向的长度 = 点p' 与点o在x轴方向上的距离**,就可得出光线与平面交点。



### 9.4.2均匀空间划分Uniform Spatial Partitions (Grids)

若对每个物体使用AABB来加速光线追踪，会存在一些缺陷：

1. **当整个场景只有一个极其复杂的单一人物模型，那么只对这一个物体做包围盒的话，相当于对效率没有任何提升**
2. **当整个场景充斥着大量的细小模型，如草，花之类的，每个模型可能只有很少的面，如果此时对每个物体求包围盒，得到的包围盒数量会相当之多，对于光线追踪效率来说效率提升有限**

基于以上两点考虑，AABB并不应该只局限于以物体模型为单位，可以更加精细的考虑到以三角面为单位。 **因此如何更好的划分场景形成不同的AABB，使得划分之后的AABB能够更好的加速光线追踪，这就是接下来要考虑的问题关键。**

那么接下来就介绍一下最简单的划分方法，**均匀空间划分**

1.对所要考虑的场景找一个包围盒：

![img](https://pic2.zhimg.com/v2-00b75031fd1fcd1bb80365ddbe308c15_b.jpg)

2.均匀划分成一个个小包围盒：

![img](https://pic3.zhimg.com/v2-a2b726db9575836741fc434ae8dd818a_b.jpg)

3.将与物体相交的包围盒都标记起来

![img](https://pic1.zhimg.com/v2-eb38b44887a94aca840f0510d34cb06c_b.jpg)

将包围盒进行均匀划分后，就可以用于判断包围盒与光线是否具有交点了。根据光线的方向判断出所有相交的方格(这一步可以利用bresenham算法)，倘若方格中存储有物体，再进一步与方格中的物体模型或是三角形面求交。

![img](https://pic1.zhimg.com/v2-e640f30f38d02ff2ecd62c735f694d40_b.jpg)

以上就是均匀空间划分的全部过程了，简单来说就是将空间划分为多个均匀的小的AABB，再根据光线方向找出相交的grid(网格)，再判断grid中是否存储了模型信息，若有则进一步求交。

这种划分方法除了**不需要与全部三角形面求交**以外，也保证了**能够生成一定数量的包围盒**，解决了对每个物体使用包围盒带来的缺陷。因为包围盒数目的多少也是性能的关键，盒子太少，没有加速效果，盒子太多，判断与盒子是否相交的次数增加，也会拖累效率。

因此这种方法最适合的场景就是空间中均匀布满了三角形面，如下图这种场景：

![img](https://pic4.zhimg.com/v2-842876370bea7f9fa2b394e938b8eb1f_b.jpg)

而如果说场景较为空旷，物体较小且分离得比较开，那么均匀分割的效果就会很差了，因为会有很多无效的方格与光线的求交过程。

### 9.4.3KD-Tree空间划分

除了均匀的空间划分方法以外，还有着许多空间划分方法，如下：

![img](https://pic4.zhimg.com/v2-eb794a92150e1b22ef1f610a590dcce7_b.jpg)

1.Oct-Tree：八叉树，每次将空间分为8个相等的部分，再递归的对子空间进行划分，因为图中是2维例子，所以只划分了4部分。当划分的子空间足够小或是空间中三角形面的数量很少的时候会停止划分。**这种方法的显著缺点是，随着维度的上升划分的空间数量会呈指数级增长。**

2.KD-Tree：每次将空间划分为两部分**(二叉树形式)**，且划分依次沿着x-axis，y-axis，z-axis，即如图中所示，第一次横着将2维空间分为上下，第二次再竖着将上下两个子空间分别划分为左右部分，依次递归划分，终止条件与八叉树类似。

3.BSP-Tree：对空间按照二分形式进行划分，即每次以二分的形式进行划分，尽量保证两边物体数量相同，而划分不再沿着固定的一个轴而是任意方向，每次也是划分成两部分**(二叉树)**，与KDTree类似。**缺点自然是划分的空间没有规则性，求交困难。**

对于Oct-Tree和BSP-Tree，它们都有明显的缺点，所以对于上面三种方法，最常用的还是KD-Tree，下面将介绍KD-Tree的具体实现步骤。

1.将空间分为两部分

![img](https://pic1.zhimg.com/v2-302491c65eb190349d934f95da3059bc_b.jpg)

2.对左右两个子空间换个方向再分为两部分**(这里只画出了有半部分，其实左边也是一样)**

![img](https://pic4.zhimg.com/v2-6c2901fe7240fe6198be3fbadd6e8627_b.jpg)

3.如此递归下去，最终得到的KD-Tree如下：

![image-20220721012433472](/images/notes/computer-graphics/image-20220721012433472.png)

KD-Tree在划分过程当中遵循这样几点：

**依次沿着x-axis,y-axis,z-axis划分，使得空间被划分的更加平衡** 

**2 划分的位置由空间中三角面的分布决定** 

**3 叶子节点存储对应空间的所有物体或三角面信息，中间节点仅存储指针指向两个子空间** 

**4 当划分空间太小或是子空间内只有少量三角形则停止划分**



自此加速KD-Tree这种加速结构就建立完成了，可以开始判断光线与物体的交点了，判断步骤如下：

1.判断光线是否与最外层的包围盒相交

![img](https://pic2.zhimg.com/v2-e5a612ef01ef5fd4b0f4e7b45f721009_b.jpg)

2.如果相交进一步判断是否与对应的两个子空间相交

![img](https://pic4.zhimg.com/v2-2f840d662f0d7b5dd95aadab4c4d08fb_b.jpg)

假设蓝色部分为**叶子结点**，那么如果光线与蓝色包围盒相交，则进一步判断与存储在叶子节点的物体信息求交。左半边判断完之后，接着判断右半部分。

![img](https://pic4.zhimg.com/v2-0ccfa5171938411f65203465d41ea353_b.jpg)

同样如果对于有半部分存在相交情况，则对于右半部分的所有子空间，递归的执行上述步骤，**直到遇到叶子结点则停止递归**，如下：

![image-20220721013048908](/images/notes/computer-graphics/image-20220721013048908.png)

KD-Tree的优缺点：

**优点：** 利用KD-Tree的结构来构建多个AABB的好处是倘若光线与哪一部分空间不相交，那么则可以省略该部分空间所有子空间的判断过程，提升了加速效率。

**缺点：** 难以判断包围盒与一个三角形面的是否相交，因此划分的过程不是那么想象的简单，其次同一个三角面可能被不同的包围盒同时占有，这两个不同包围盒内的叶节点会重复存储这一个三角形面，浪费存储空间。

> 这些划分方法都或多或少存在着一些问题，这些技术在业界之中以及逐渐不再被多使用。

### 9.4.4Bounding Volume Hierarchy(BVH)

BVH与前几种方法最显著的区别就是，**不再以空间作为划分依据，而是从对象,即三角形面的角度进行划分**，步骤如下： 

1.同样找出场景的整体包围盒作为根节点。

![img](https://pic2.zhimg.com/v2-70193926724bf8bc2a5bae00bbd7ddb1_b.jpg)

2.找到合适的划分点，将最大包围盒内的三角形面分为两部分，再分别重新计算新的包围盒

![img](https://pic1.zhimg.com/v2-bca572b39a57a86697aa9f35c35c6240_b.jpg)

可以发现，虽然包围盒产生了重叠，但是**对于每个三角形面只会存储在一个包围盒中**，解决了KD-Tree重复存储的问题。

3.递归的对所有子空间重复上述步骤，最终可以建立出如下图的所示的树形结构，同样为了画图方便，只进行了左半部分的划分，右半部分其实同理。

![img](https://pic4.zhimg.com/v2-ab08eb6c85843a732f78828644f02117_b.jpg)

**注意事项：**

1. 每次划分一般**选择最长的那一轴进行划分**，并在选定的划分点进行划分。
2. 划分点要求：以当前包围盒内所有三角形面在选定轴上的重心坐标值作为一组数据，选择这组数据的中位数对应的三角形面作为划分点。如此便能保证划分的三角形左右两边三角形数量尽可能相同,**使得树形结构建立的更加平衡，深度更小，平均搜索次数更少，提高了效率**。
3. 与KD-Tree一样，中间节点不存储物体三角面信息，只在叶节点中存储，终止条件可设定为当前包围盒内三角形数量足够少时。



最后给出这样一个BVH加速结构遍历节点的伪代码：

![img](https://pic4.zhimg.com/v2-d626a6bf35f46e6372c8bb3cb246d84b_b.jpg)

## 9.5辐射度量学

​	**为什么需要辐射度量学？**

在前面，我们对光线亮度的定义，都是简单的用三维向量(R,G,B)颜色来表示的，不具有任何的单位，这是不符合实际情况的。

对于前面提到过的Blinn-Phong局部光照模型，还是Whiled-Style风格的光线追踪，对光线强度的定义都是不准确的，并且**Whiled-Style**的光线追踪只对镜面反射和折射进行追踪并用于计算着色点的颜色，**没有对漫反射项进行追踪，无法得出准确的模型。**

**如果想要得到完全正确的模型，就必须要使用对应的物理量来准确的表示光线。**因此就要用到辐射度量学。



而**辐射度量学是对光照的一套测量系统和单位，它能够准确的描述光线的物理性质。**

它包含了几个关于光线的概念，分别为： **辐射能量(Radiant energy)，辐射通量(Radiant flux)，辐射强度(Radiant intensity)，irradiance，radiance**。下面就将一一介绍。



### 9.5.1辐射能量(Radiant energy)和辐射通量(Radiant flux)



**1.Radiant energy的定义：**

![img](https://pic3.zhimg.com/v2-af57b246bdaf1e68e219ad003ededa68_720w.jpg?source=d16d100b)



**辐射能量Radiant energy就是指辐射出来的电磁能量，用Q表示，单位为焦耳。**可以用物理当中的**做功**的大小来进行类比。



**2.Radiant flux(power)的定义：**

![img](https://picx.zhimg.com/v2-e66e744741aacbb2f311c3b8cfa5284d_720w.png?source=d16d100b)

所谓辐射通量Radiant flux或者说辐射功率Radiant power，其实就是指单位时间内的辐射能量。同样也可以用物理当中的**功率**来进行类比。

> 一般来说偏向用radiant flux来衡量**光线亮度**，因为对于Radiant energy来说，时间越长，一个物体的Radiant energy肯定是越大的，无法用Radiant energy来对两个光源强度进行比较，所以一般使用单位时间内的能量即radiant flux来进行比较，衡量。



### 9.5.1 辐射强度(Radiant intensity)，Irradiance和Radiance

![img](https://pic2.zhimg.com/v2-039fbcb784ca5531560b50b69a9cca68_720w.jpg?source=d16d100b)

由上图可以看出：

1. **Radiant itensity其实就是指从光源出发朝向某一方向上的亮度**
2. **Irradiance指单位平面内所接受到的光线亮度**，即单位面积上的功率
3. **radiance衡量的是一条传播光线所具有的亮度(不受传播方向影响而改变)**

> 这里的亮度也可以理解为radiant flux(power)



#### 	9.5.1.1辐射强度(Radiant intensity)

**Radiant intensity的定义：**

![img](https://pic2.zhimg.com/v2-ff2e020aa81d545c785a4dc0d558bca8_720w.jpg?source=d16d100b)

Radiant intensity表示的是单位立体角下的光照亮度，即从光源发出的**每单位立体角上的功率**。

**那么立体角又是什么？**

solid angle其实就是对应二维空间中圆的弧度在三维空间中球上的拓展，即它表示三维空间中的夹角。

 首先看在二维计算弧度公式如下：

![img](https://picx.zhimg.com/v2-cfbc6ba4ed667f7586b946364f73b27c_720w.jpg?source=d16d100b)

那么对应在三维上的球的弧度(立体角)，扩展如下：

![img](https://pica.zhimg.com/v2-c181f1010783556ce6fb8d1755ba8185_720w.jpg?source=d16d100b)

即立体角度表示所**对应球上的投影面积A 比上半径r的平方**，而整个球的立体角为![[公式]](https://www.zhihu.com/equation?tex=4%5Cpi)。

知道了立体角的定义，那么微分立体角![[公式]](https://www.zhihu.com/equation?tex=d%5Comega)计算如下：

![img](https://pic3.zhimg.com/v2-08bd4e7fe0adbef6e11f8dc77f344001_720w.jpg?source=d16d100b)

**先选定三维空间中的一个方向**，我们可以用![[公式]](https://www.zhihu.com/equation?tex=%5Ctheta%2C%5Cphi)进行表示，θ表示这个方向与向上方向的轴的夹角，φ表示绕着向上方向的轴旋转的角度。

那么对这**两个角度分别增加一个微分值dθ和dφ**，就会在球体**表示出一段微分投影面积A**，其中![[公式]](https://www.zhihu.com/equation?tex=rd%5Ctheta)就是微分面积元的高，![[公式]](https://www.zhihu.com/equation?tex=rsin%5Ctheta+d%5Cphi)是微分面积元的宽，以此得出dA的值。最后再根据立体角的定义计算出单位立体角。

通过图中式子可知，单位立体角表示的是一段单位投影面积，那么我们将所有的单位立体角积分起来，不就能得到整个投影的面积了吗？验证如下：

![[公式]](https://www.zhihu.com/equation?tex=%5Cbegin%7Baligned%7D+%5COmega+%26%3D%5Cint_%7BS%5E%7B2%7D%7D+%5Cmathrm%7Bd%7D+%5Comega+%5C%5C+%26%3D%5Cint_%7B0%7D%5E%7B2+%5Cpi%7D+%5Cint_%7B0%7D%5E%7B%5Cpi%7D+%5Csin+%5Ctheta+%5Cmathrm%7Bd%7D+%5Ctheta+%5Cmathrm%7Bd%7D+%5Cphi+%5C%5C+%26%3D4+%5Cpi+%5Cend%7Baligned%7D%5C%5C)

可以发现，得出来的整个投影面积为![[公式]](https://www.zhihu.com/equation?tex=4%5Cpi)，表明dw投影的目标是半径为1的一个单位球。

那么通过上述定义，对**各向同性点光源**计算Radiant intensity如下所示：

![img](https://pic1.zhimg.com/v2-ee0c1e7d905b47a0de73f60238b29f2e_720w.jpg?source=d16d100b)

I 代表各个方向上的亮度Radiant intensity，w表示立体角，φ表示辐射通量即整个光源的光照亮度。

因为各项同性点光源所有方向上的亮度都与方向无关，因此I是一个常量，因此立体角可以直接积分出来为![[公式]](https://www.zhihu.com/equation?tex=4%5Cpi)，最终计算得![[公式]](https://www.zhihu.com/equation?tex=I+%3D+%5Cfrac%7B%5CPhi%7D%7B4%5Cpi%7D)。

> 如果不是各项同性的话这里的![[公式]](https://www.zhihu.com/equation?tex=I%28%5Comega%29)应该为一个关于![[公式]](https://www.zhihu.com/equation?tex=%5Comega)方向的的函数



#### 	9.5.1.2辐照度**Irradiance**

![img](https://pica.zhimg.com/v2-594c083ca0df39a60bd1021a0449d93a_720w.jpg?source=d16d100b)

irradiance是指每单位**照射**面积所接收到的光照亮度，单位如图中所示。

irradiance能够解释此前在Blinn-Phong模型中我们提到的多个概念，比如为什么要对光源方向乘上cosθ，原因如下：

![img](https://pic2.zhimg.com/v2-783a8236548da199f5f463bec1067314_720w.jpg?source=d16d100b)

当光线垂直照射平面时，如上图左边所示，**照射**到平面上的面积与光线本身的“宽度一致”。但当光线斜着照射到平面时，此时的**照射**面积就不再是光线本身的“宽度”了，具体来说此时的照射面积![[公式]](https://www.zhihu.com/equation?tex=A_2+%3D+A%2Fcos%5Ctheta)。

那么针对右边情况的irradiance的计算就应该为：

![[公式]](https://www.zhihu.com/equation?tex=E2+%3D+%5CPhi%2FA_2%3D%5CPhi+cos%5Ctheta%2FA)，相对于![[公式]](https://www.zhihu.com/equation?tex=E1%3D%5CPhi%2FA)多了一个![[公式]](https://www.zhihu.com/equation?tex=cos%5Ctheta)。

这也就能够用irradiance解释了为什么此前在Blinn-Phong模型中通常要乘上一个cosθ。



此外，Blinn-Phong模型所提到的光线越远会越加衰减的概念，也能用irradiance解释：

![img](https://picx.zhimg.com/v2-1b60efad48a95bee425e70b4ee638fa6_720w.jpg?source=d16d100b)

因为光源的功率是保持不变的即φ保持不变，而随着距离光源原来越远，表示光照强度的球体面积越大越大，即分子A越大，那么就使得irradiance越小，即**单位面积内接受到的功率越小**，这是正确的。



#### 9.5.1.3辐射率**Radiance**

![img](https://pic1.zhimg.com/v2-2abc66f02abec7c085ed78e41033015d_720w.jpg?source=d16d100b)

所谓radiance就是指**每单位立体角，每单位垂直面积的功率**，直观来看的话，很像是Intensity和irradiance的结合。**它同时指定了光的方向与照射到的表面所接受到的亮度**。



但这里有一个细微的**区别**，在irradiance中定义的**每单位照射面积**，而在radiance当中，为了更好的使其成为描述一条光线传播中的亮度，且在传播过程当中大小不随方向改变，所以在定义中关于接收面积的部分是**每单位垂直面积**，而这一点的不同也正解释了图中式子分母上的![[公式]](https://www.zhihu.com/equation?tex=cos%5Ctheta)，具体可以观察如下图：

![img](https://picx.zhimg.com/v2-f4069d6992189e1bd74eb8d4af371dbb_720w.jpg?source=d16d100b)

即图中的![[公式]](https://www.zhihu.com/equation?tex=dA)是irradiance中定义所对应的，而![[公式]](https://www.zhihu.com/equation?tex=%7Bd%7D+A%5E%7B%5Cperp%7D)才是radiance中所定义的面积。二者之间的关系为![[公式]](https://www.zhihu.com/equation?tex=%7Bd%7D+A%5E%7B%5Cperp%7D+%3D+dAcos%5Ctheta)。



**radiance和irradiance的关系：**

结合两者的定义，可以得出如下等式：

![[公式]](https://www.zhihu.com/equation?tex=L%28%5Cmathrm%7Bp%7D%2C+%5Comega%29%3D%5Cfrac%7B%5Cmathrm%7Bd%7D+E%28%5Cmathrm%7Bp%7D%29%7D%7B%5Cmathrm%7Bd%7D+%5Comega+%5Ccos+%5Ctheta%7D+%5C%5C)

进一步推导得到：

![img](https://pic1.zhimg.com/v2-91a45fb046a362b5c6c4b767b231354b_720w.jpg?source=d16d100b)

观察一下积分后的式子，![[公式]](https://www.zhihu.com/equation?tex=E%28p%29)就是点p的irradiance，其物理含义是上文所提到过的点p上**每单位照射面积的功率**，而![[公式]](https://www.zhihu.com/equation?tex=L_i%28p%2C%5Comega%29)指入射光**每立体角，每垂直面积的功率**，因此积分式子右边的![[公式]](https://www.zhihu.com/equation?tex=cos%5Ctheta)解释了面积上定义的差异，而对![[公式]](https://www.zhihu.com/equation?tex=d%5Comega)积分，则是相当于对所有不同角度的入射光线做一个求和，那么该积分式子的物理含义便是，一个点(微分面积元)所接收到的亮度(irradiance)，由所有不同方向的入射光线亮度(radiance)共同贡献得到，而这些不同的方向可表示成一个半球。



### 9.5.2双向反射分布函数(BRDF)和反射方程

通过上述所有辐射度量学各种概念的定义之后，我们可以从这样一个角度理解光线的反射，如下图所示：

![img](https://picx.zhimg.com/v2-4b994e259e57655f1145a51b3832ac75_720w.jpg?source=d16d100b)

这表示：**一个点(微分面积元)在接收到一定方向上的亮度(**![[公式]](https://www.zhihu.com/equation?tex=dE%28%5Comega_i%29)**)之后，再向不同方向把能量辐射出去(**![[公式]](https://www.zhihu.com/equation?tex=dL_r%28%5Comega_r%29)**)**

再根据不同的物体表面材质的角度去理解：

不同物体表面材质自然会把一定方向上的入射亮度(![[公式]](https://www.zhihu.com/equation?tex=dE%28%5Comega_i%29%29)反射到不同的方向的光线上(![[公式]](https://www.zhihu.com/equation?tex=dL_r%28%5Comega_r%29))，如果物体表面完全光滑，则会把入射光线完全反射到镜面反射方向，其它方向则完全没有。如果物体表面完全粗糙，则会把入射光线均匀的反射到所有方向(漫反射)。



**而所谓BRDF就是描述这样一个从不同方向入射之后，反射光线分布情况的函数，定义如下：**

![img](https://pic3.zhimg.com/v2-690f3e96bd2730eeda4255a21c9e330f_720w.jpg?source=d16d100b)

上图中下方的式子即为BRDF，它接收两个参数，入射光方向![[公式]](https://www.zhihu.com/equation?tex=%5Comega_i),反射光方向![[公式]](https://www.zhihu.com/equation?tex=%5Comega_r)，函数值为反射光的radiance与入射光的iiradiance的比值。其实BRDF就是在**表明从wi方向来的光会有多少光会反射到wr方向。**



我们知道，![[公式]](https://www.zhihu.com/equation?tex=%5Comega_r)方向具有的光照亮度，不仅贡献于一个入射方向![[公式]](https://www.zhihu.com/equation?tex=%5Comega_i)，而是**贡献于全部方向的入射光反射到![[公式]](https://www.zhihu.com/equation?tex=%5Comega_r)的光照亮度的累加**。

因此，我们就能够借助BRDF定义出光线的**反射方程**：

![img](https://pic1.zhimg.com/v2-ac12ff2871a3666a07b1d91b8820d4d9_720w.jpg?source=d16d100b)

即摄像机所接受到的![[公式]](https://www.zhihu.com/equation?tex=%5Comega_r)方向上的反射光，是由所有不同方向上入射光线的irradiance贡献得到的(即图中式子的![[公式]](https://www.zhihu.com/equation?tex=L_%7Bi%7D%5Cleft%28%5Cmathrm%7Bp%7D%2C+%5Comega_%7Bi%7D%5Cright%29+%5Ccos+%5Ctheta_%7Bi%7D+%5Cmathrm%7Bd%7D+%5Comega_%7Bi%7D))，而不同方向入射光线的irradiance对反射方向![[公式]](https://www.zhihu.com/equation?tex=%5Comega_r)的贡献程度则由物体表面材质决定，所以乘上了一个BRDF函数。

到这里，通过辐射度量学，以及BRDF最终得到的反射方程正是一个**完全正确的光线传播模型了**。



仔细观察反射模型，可以发现，计算一个出射方向的radiance，会依赖到许多入射方向的radiance。

而对于入射光线的radiance，它不仅仅是光源所引起的**(直接光照)**，还有可能是其他物体上着色点的反射光线的radiance，恰好反射到当前的着色点p**(间接光照)**，同时其他物体上的反射光线的radiance依然也是由直接光照和间接光照构成，因此这与whitted-style当中的光线追踪过程十分类似，是一个递归的过程。

![img](https://pic2.zhimg.com/v2-713d854abe8bcc32710b7292563326a6_720w.jpg?source=d16d100b)



### 9.5.3渲染方程

渲染方程与反射方程唯一的不同就是在于**渲染方程在反射方程的基础之上加了一个自发光项**(Emission term)，从而使得反射方程更加普遍的用于渲染计算当中。

![[公式]](https://www.zhihu.com/equation?tex=L_%7Bo%7D%5Cleft%28p%2C+%5Comega_%7Bo%7D%5Cright%29%3DL_%7Be%7D%5Cleft%28p%2C+%5Comega_%7Bo%7D%5Cright%29%2B%5Cint_%7B%5COmega%5E%7B%2B%7D%7D+L_%7Bi%7D%5Cleft%28p%2C+%5Comega_%7Bi%7D%5Cright%29+f_%7Br%7D%5Cleft%28p%2C+%5Comega_%7Bi%7D%2C+%5Comega_%7Bo%7D%5Cright%29%5Cleft%28n+%5Ccdot+%5Comega_%7Bi%7D%5Cright%29+%5Cmathrm%7Bd%7D+%5Comega_%7Bi%7D+%5C%5C)

其中![[公式]](https://www.zhihu.com/equation?tex=L_e%28p%2C%5Comega_o%29)为自发光项，反射方程中的![[公式]](https://www.zhihu.com/equation?tex=cos%5Ctheta)用，![[公式]](https://www.zhihu.com/equation?tex=n%5Ccdot%5Comega_i)代替。



**渲染方程的的含义：**

我们先从从一个点光源和单个物体的场景开始理解渲染方程：

![img](https://pic4.zhimg.com/v2-80d5e7a9cb7533eaa48ea76f658a56c1_720w.jpg?source=d16d100b)

> 点光源对一个点来说自然只有一个方向有入射光，所以这里没有了积分

 当场景中存在多个点光源一个物体的情况：

![img](https://pic3.zhimg.com/v2-6bf8c6b5bee54674648d8805a34c133c_720w.jpg?source=d16d100b)

在点光源计算的基础上，将这些所有的点光源的贡献全部求和即可。



当存在面光源时的情况：

![img](https://picx.zhimg.com/v2-20ef57e7db1040edd7de6797b0df91bd_720w.jpg?source=d16d100b)

其实面光源就相当于无穷多个点光源的集合，若能够确定不同立体角方向的面光源的入射光radiance，那么只需要对面光源所在的立体角范围进行积分即可。



那么更进一步的，再在场景当中加入其它物体，使得物体之间发生光线交互之后是什么情况呢：

![img](https://pic2.zhimg.com/v2-aa6ee1c6af3ac2c8f7dadfdf4920d9c4_720w.jpg?source=d16d100b)

如上图所示，可以把其它物体同样考虑成面光源，对其所占立体角进行积分即可，只不过对其它物体的立体角积分不像是面光源所有入射方向都有radiance，物体的立体角可能只有个别几个方向有入射的radiance**(即物体光线反射之后恰好照射到着色点x的反射方向)**，其它方向没有，但本质上都可以视作是面光源。



观察一下图中的渲染方程可以发现除了入射radiance和要求的出射radiance，其它所有项都是知道的，那么可以将上式进一步写成如下图下方所示的式子：

![img](https://pic3.zhimg.com/v2-995a0c3a7f373a80ceaa9c9fff9de5f7_720w.jpg?source=d16d100b)

这是经过严格数学推导得出的方程，与原来的等式一一对应。

再接着，可以把该式子离散化写为线性代数的形式：

![img](https://pic1.zhimg.com/v2-cf43f163f31001283275a91ecb22f493_720w.jpg?source=d16d100b)

经过两步严格且正确的数学推导后，得到了这样一个式子：

![[公式]](https://www.zhihu.com/equation?tex=L%3DE%2BKL+%5C%5C)

其中L,E,K都是矩阵形式，L其实就是想要求得的反射光，E是自发光其实就是光源的发光项，K可以理解为对光线进行反射的一种操作(因为它由BRDF化来的)。

接着，我们再通过各种变换推导出：

![[公式]](https://www.zhihu.com/equation?tex=%5Cbegin%7Baligned%7D+L+%26%3DE%2BK+L+%5C%5C+IL-K+L+%26%3DE+%5C%5C+%28I-K%29+L+%26%3DE+%5C%5C+L+%26%3D%28I-K%29%5E%7B-1%7D+E+%5Cend%7Baligned%7D%5C%5C)

其中![[公式]](https://www.zhihu.com/equation?tex=I)为单位矩阵，然后在对![[公式]](https://www.zhihu.com/equation?tex=%28I-K%29%5E%7B-1%7D)进行类似泰勒开展的过程后：

![[公式]](https://www.zhihu.com/equation?tex=%5Cbegin%7Barray%7D%7Bl%7D+L%3D%5Cleft%28I%2BK%2BK%5E%7B2%7D%2BK%5E%7B3%7D%2B%5Cldots%5Cright%29+E+%5C%5C+L%3DE%2BK+E%2BK%5E%7B2%7D+E%2BK%5E%7B3%7D+E%2B%5Cldots+.+%5Cend%7Barray%7D%5C%5C)	

观察这个式子，E是光源所发出的光，K为反射算子，这样一个式子的物理含义如下图所示：

![img](https://pic1.zhimg.com/v2-91eedfd2bb5d78841807410df577d921_720w.jpg?source=d16d100b)

E为光源发出的光，KE则代表对光源反射一次的结果，即直接光照，那么前两项之和就是**光栅化**当中着色所考虑的结果。

对于全局光照来说，则是考虑了全部的结果，即还考虑了![[公式]](https://www.zhihu.com/equation?tex=K%5E2E)，即一次弹射的间接光照，![[公式]](https://www.zhihu.com/equation?tex=K%5E3E)就是两次弹射的间接光照，依次类推。

所以通过渲染方程可以发现，**一个点的反射光=这个点的自发光+直接光照+多次间接光照**。而这一切都是从渲染方程推导而来的，因此这也正是渲染方程的**物理意义**。



最后以几张基于物理渲染的图片来看看考虑不同情况时所呈现出来图像是怎样的：

1.只考虑E+KE，即光栅化过程会执行的计算，没有考虑间接光照。

![img](https://pic2.zhimg.com/v2-e089c847c76885d7fd2d16dacd6926dd_720w.jpg?source=d16d100b)

2.两次反射，考虑到一次弹射的间接光照：

![img](https://pic1.zhimg.com/v2-8d29adb7ef636cee958d858dd4f19dae_720w.jpg?source=d16d100b)

​	3.3次反射，考虑到两次弹射的间接光照：

![img](https://picx.zhimg.com/v2-63e675a1a7ea4bc637c4412393008b96_720w.jpg?source=d16d100b)

可见，考虑次数越多，图片会呈现越真实的效果。

而当次数多到一定次数时，就会趋近收敛，图片不再发生变化。那是因为经过多次反射后的光照亮度会越来越小，反射多到一定程度后其光照亮度小到无需考虑。



## 9.6蒙特卡洛路径追踪

蒙特卡洛路径追踪也是一种实现光线追踪的方法，相比于Whitted-Style光线追踪，它考虑到了漫反射项，是一个正确的全局光照模型。

**通过蒙特卡洛路径追踪，解出渲染方程**，利用渲染方程表示的正确的光线传播形式，计算出屏幕上每一个点的像素值，来实现光线追踪。



### 9.6.1蒙特卡洛积分(Monte Carlo Integration)

蒙特卡洛积分，顾名思义就是一种求积分的方法，当一个积分很难通过解析的方式得到答案的时候，可以通过蒙特卡洛的方式近似得到积分结果，如下图所示：

![img](https://pic4.zhimg.com/v2-49dba6285defd950f23247805bdc46ab_b.jpg)

显然对于这样一个函数，很难去用一个数学式子去表示，因此无法用一般解析的方法直接求得积分值，而这时候就可以采用蒙特卡洛积分的方法巧妙的求得积分值。

**蒙特卡洛积分的原理：对函数值进行多次采样求均值作为积分值的近似**

我们知道，常用的黎曼积分是将函数切分成许多个细长的长方形然后累加起来得到近似值的，

而蒙特卡洛积分也是将函数切分成长方形，但是它是以每个点的函数值作为高，函数边界作为长的形式来切分成一个大长方形，然后将每个点得到的长方形累加起来得均值，作为积分值的近似。

**蒙特卡洛积分的定义如下：**

![img](https://pic4.zhimg.com/v2-89678cd612b45b024bed2789acf275f3_b.jpg)

若我们希望求出一个函数![[公式]](https://www.zhihu.com/equation?tex=f%28x%29)在积分域![[公式]](https://www.zhihu.com/equation?tex=%5Ba%2Cb%5D)上的积分值，且选定了一个概率密度函数，通过对该函数来进行多次的函数值采样，最后估计的值如图中最下方式子所示。

**蒙特卡洛积分式的推导如下：**

当对一个函数求均值时，其实就是对函数就期望值，那么就有：

![[公式]](https://www.zhihu.com/equation?tex=%5Cfrac%7B1%7D%7BN%7D+%5Csum_%7Bi%3D1%7D%5E%7BN%7D+%5Cfrac%7Bf%5Cleft%28X_%7Bi%7D%5Cright%29%7D%7Bp%5Cleft%28X_%7Bi%7D%5Cright%29%7D+%5Capprox+%5Cmathbb%7BE%7D_%7Bx%5Csim+p%28x%29%7D%28%5Cfrac%7Bf%5Cleft%28x%5Cright%29%7D%7Bp%5Cleft%28x%5Cright%29%7D%29+%5C%5C)

即蒙特卡洛积分就是在求函数f(x)/p(x)的近似期望值。

而对一个已知服从p(x)分布的函数f(x)/p(x)，求期望的方式如下：

![[公式]](https://www.zhihu.com/equation?tex=%5Cbegin%7Baligned%7D+%5Cmathbb%7BE%7D_%7BX_i%5Csim+p%28x%29%7D%28%5Cfrac%7Bf%5Cleft%28X_%7Bi%7D%5Cright%29%7D%7Bp%5Cleft%28X_%7Bi%7D%5Cright%29%7D%29+%26%3D%5Cint_%7Ba%7D%5E%7Bb%7D+%5Cfrac%7Bf%28x%29%7D%7Bp%28x%29%7Dp%28x%29d+x%5C%5C+%26%3D%5Cint_%7Ba%7D%5E%7Bb%7D+f%28x%29d+x%5Cend%7Baligned%7D%5C%5C)

可以发现，该函数的期望值就是原函数f(x)的无偏积分值。

通过以上推导即可明白**蒙特卡洛的近似正是对积分值的一个无偏估计。**



在这里，我们**都使用最简单的一种采样方式——均匀采样**，即采样到的每个点的概率是相同的，即概率密度函数是一个常数C。如下：

![image-20220725000317920](/images/notes/computer-graphics/image-20220725000317920.png)

因为概率密度函数是一个常数，那么可以求出这个常数值为1/b-a，与函数边界有关。

那么**蒙特卡洛积分**可以转变成如下形式：

![img](https://pic4.zhimg.com/v2-cdfc9bd57ff05fe32ad48e29fe507c97_b.jpg)

通过这个公式也可以发现，蒙特卡洛积分就是在**求所有长方形的面积的累加和，并除以采样次数N来得到一个均值**来作为函数积分值的近似。

因此，**蒙特卡洛在此来说就是一个帮助求得困难积分值的方法**。表达式如下：

![image-20220725001230476](/images/notes/computer-graphics/image-20220725001230476.png)

> **蒙特卡洛积分注意事项：**
>
> 1. **对于采样次数，采样次数越多，得到的误差越小。**随着采样次数增加，计算的长方形数量增加，得到的期望值更接近。而当只有一次采样时，就会选取某一个长方形面积来近似原函数面积，误差很大。
> 2. 采样是对X轴上的值进行采样，积分也是对X求积分。



### 9.6.2蒙特卡洛路径追踪(Monte Carlo Path Tracing)

**求解渲染方程：**

实现路径追踪之前，我们需要知道如何求出渲染方程:

![[公式]](https://www.zhihu.com/equation?tex=L_%7Bo%7D%5Cleft%28p%2C+%5Comega_%7Bo%7D%5Cright%29%3DL_%7Be%7D%5Cleft%28p%2C+%5Comega_%7Bo%7D%5Cright%29%2B%5Cint_%7B%5COmega%5E%7B%2B%7D%7D+L_%7Bi%7D%5Cleft%28p%2C+%5Comega_%7Bi%7D%5Cright%29+f_%7Br%7D%5Cleft%28p%2C+%5Comega_%7Bi%7D%2C+%5Comega_%7Bo%7D%5Cright%29%5Cleft%28n+%5Ccdot+%5Comega_%7Bi%7D%5Cright%29+%5Cmathrm%7Bd%7D+%5Comega_%7Bi%7D+%5C%5C)

可以发现，渲染方程的难点在于积分的计算，以及它是一个递归的运算。

我们先舍弃自发光项，重点关注积分的计算，即反射方程的计算：

![[公式]](https://www.zhihu.com/equation?tex=L_%7Bo%7D%5Cleft%28p%2C+%5Comega_%7Bo%7D%5Cright%29%3D%5Cint_%7B%5COmega%5E%7B%2B%7D%7D+L_%7Bi%7D%5Cleft%28p%2C+%5Comega_%7Bi%7D%5Cright%29+f_%7Br%7D%5Cleft%28p%2C+%5Comega_%7Bi%7D%2C+%5Comega_%7Bo%7D%5Cright%29%5Cleft%28n+%5Ccdot+%5Comega_%7Bi%7D%5Cright%29+%5Cmathrm%7Bd%7D+%5Comega_%7Bi%7D+%5C%5C)

而对于这种复杂函数的积分计算，就需要用到**蒙特卡洛积分来求**，而要使用蒙特卡洛积分，就需要知道被积分目标的概率密度函数pdf。

我们知道此时的被积分值为![[公式]](https://www.zhihu.com/equation?tex=%5Comega_i)，那么选定![[公式]](https://www.zhihu.com/equation?tex=%5Comega_i+%5Csim+p%28%5Comega_i%29)，得出积分近似结果如下：

![[公式]](https://www.zhihu.com/equation?tex=L_%7Bo%7D%5Cleft%28p%2C+%5Comega_%7Bo%7D%5Cright%29+%5Capprox+%5Cfrac%7B1%7D%7BN%7D+%5Csum_%7Bi%3D1%7D%5E%7BN%7D+%5Cfrac%7BL_%7Bi%7D%5Cleft%28p%2C+%5Comega_%7Bi%7D%5Cright%29+f_%7Br%7D%5Cleft%28p%2C+%5Comega_%7Bi%7D%2C+%5Comega_%7Bo%7D%5Cright%29%5Cleft%28n+%5Ccdot+%5Comega_%7Bi%7D%5Cright%29%7D%7Bp%5Cleft%28%5Comega_%7Bi%7D%5Cright%29%7D+%5C%5C)

得出渲染方程的解之后，我们就可以用这个解来计算光照了。



**对光照的计算：**

![img](https://pic2.zhimg.com/v2-26f8046689feafff2d84e8422e4575a1_b.jpg)

我们首先考虑**直接光照**部分，只有当采样的方向![[公式]](https://www.zhihu.com/equation?tex=%5Comega_i)**击中光源**的时候，光源才会对该着色点有贡献，计算伪代码如下：

![img](https://pic2.zhimg.com/v2-b47375a846c2c970fe94fa8407d64eed_b.jpg)

随机选取N个方向![[公式]](https://www.zhihu.com/equation?tex=%5Comega_i)，初始光照强度为0，对每个方向都作出一条射线，若能打到光源，则利用蒙特卡洛积分计算出这个方向的贡献的光照强度。

除了直接光照外，我们还需要计算**间接光照**，即当采样的![[公式]](https://www.zhihu.com/equation?tex=%5Comega_i)方向碰撞到了别的物体，如下图所示：

![img](https://pic3.zhimg.com/v2-2bf4ed87211fa8756bd2982e7f7b51e6_b.jpg)

可以发现，当前方向受到的光照就是点Q接收到的直接光照并反射到这个方向的光，那么我们就要把点P当做人眼位置，点Q当做着色点，计算出点Q在该方向上受到的直接光照。因此，我们就要用到类似Whitted-Style光线追踪的递归方式，先计算出Q点![[公式]](https://www.zhihu.com/equation?tex=%5Comega_i)方向收到的直接光照，再计算P点![[公式]](https://www.zhihu.com/equation?tex=%5Comega_i)方向收到的间接光照，伪代码如下：

![img](https://pic2.zhimg.com/v2-cfa9e75a770b298b95eaa592b4726611_b.jpg)

至此，我们成功通过蒙特卡洛的方式解出了渲染方程的积分值，也通过考虑直接光照与间接光照解决了递归的问题。但是这种方法有一个严重的问题，那就是复杂度会非常的高，达到了指数级别，如下：

![img](https://pic1.zhimg.com/v2-3ac15235ec0e981aaae4e632005644d4_b.jpg)

我们通过每次对光线方向的采样从而解出方程，假设每次采样100条，那么从人眼出发的第一次采样就是100条，在进行第二次反射之后就是10000条，依次类推，反射越多次光线数量便会指数级增长，计算量会无法负担，那么解决这个问题办法**唯有每次只采样一个方向，即N=1时rays=1**。伪代码如下：

![img](https://pic2.zhimg.com/v2-4166c72edb9154d759c4f02340c2cf15_b.jpg)

可以发现，我们现在每次只采样一个方向，那么每次递归就不再需要进行For循环的操作来计算光照，**每次递归只计算一次光照，大大减少了时间复杂度。**

但是，每次如果只采样一个方向那么**所带来的问题**也是显而易见的，我们知道**对于蒙特卡洛积分，样本越少显然偏差越大**，所以若我们每次只采样一个方向那么计算出来的光照误差会非常大。

解决这个问题的办法就是**对一个像素进行多次的路径追踪，对结果求平均值。**因为我们之前每次都是以人眼为起始点，穿过像素点中心来发射一条光线进行一次路径追踪。而现在我们以一个像素为单位，对该像素发射出多条光线进行路径追踪，然后对多条路径的结果求平均值，并作为该像素点的最终光照。如下：

![img](https://pic1.zhimg.com/v2-271216ad202de93f81a88736feca7920_b.jpg)

实现这个方法的伪代码如下：

![img](https://pic2.zhimg.com/v2-0b1bd71c9b0646340f63a1380903f371_b.jpg)

可以发现，我们现在是**对一个像素的位置进行多次采样，射出多条光线进行路径追踪，且每次反射的方向只采样一次。**相比于之前的对每个像素点只射出一条光线，且对光线每次反射的方向进行按分布多次采样的方法，**大大降低了时间复杂度。**



至此为止，我们还没有解决所有的问题，因为**对于递归而言，我们需要一个base case来终止递归**，进行出栈操作。而我们前面的shade(..)函数是一个递归函数，但是我们没有为其设置一个base case。

对于蒙特卡洛路径追踪，它并没有用类似Whitted-Style光线追踪当中设定反射深度(最大反射次数)显示的给出递归出口的方法，而是采用了**俄罗斯轮盘赌(Russian Roulette)**的方法。

![img](https://pic3.zhimg.com/v2-0a56506e94dd87a4261c4db18c4df26e_b.jpg)

**什么是俄罗斯轮盘赌？**

举例说明，给你一把左轮，两发子弹，你不知道哪一发会真正的射出子弹，因此拿这把左轮射自己，你有4/6的概率活下来，这就是俄罗斯轮盘赌的概念。

我们将其应用在路径追踪当中，首先设定一个概率![[公式]](https://www.zhihu.com/equation?tex=P), 有P的概率光线会继续递归并设置返回值为![[公式]](https://www.zhihu.com/equation?tex=L_o+%2FP)，有![[公式]](https://www.zhihu.com/equation?tex=1-P)的概率光线停止递归，并返回0。这样巧妙的设定之下光线一定会在某次反射之后停止递归，并且计算的结果依然是无偏的，因为Radiance的期望不变，证明如下：

![[公式]](https://www.zhihu.com/equation?tex=E%3DP%5E%7B%5Cstar%7D%28L+o+%2F+P%29%2B%281-P%29%5E%7B%5Cstar%7D+0%3DL_%7B0%7D+%5C%5C)

那么，我们就可以使用俄罗斯轮盘赌的方法，在不改变计算结果的情况下，还为函数提供了一个base case即递归的出口。伪代码如下：

![img](https://pic3.zhimg.com/v2-b89455bc8933ef9eed64d92f0690a4e6_b.jpg)

可以看到，我们在前面代码基础上添加少部分代码：

1. 人为的设置一个一个概率![[公式]](https://www.zhihu.com/equation?tex=P)，认为有一个![[公式]](https://www.zhihu.com/equation?tex=P)的概率光线会继续递归。
2. 在[0,1]之间随机选取一个值ksi。
3. 若ksi大于一个![[公式]](https://www.zhihu.com/equation?tex=P)，那么认为光线不会继续递归下去，否则则继续进行递归操作。(当光线射到光源就会返回一个光照值)



为函数添加了递归出口之后，当前的路径追踪算法还剩下一个小问题，那就是路径追踪效率非常的低，如图所示：

![img](https://pic3.zhimg.com/v2-00d6036dae14d6bdc5cf819f8149cee6_b.jpg)

因为对于我们实现的算法，只有光线打到了光源，才会返回一个光照值，而我们现在对每次反射方向是均匀采样一次的，那么按照比例，采样到的方向很少能够打到光源，尤其是**当光源越来越小时,能够打到光源的方向就越来越少**，那么大部分采样结果都无法返回一个光照值，使得**大量采样的光线都被浪费**了。



那么为了减少这种浪费，我们在计算直接光照的时候，改变为**直接对光源进行采样！**这样我们所有采样的点都是从光源出发的，肯定能够打到光源，没有光线会被浪费。

假设光源的面积为A，并且依旧认为采样**服从均匀分布**，那么对光源进行采样的 ![[公式]](https://www.zhihu.com/equation?tex=pdf+%3D+1%2FA)，但我们知道，原始的渲染方程：

![[公式]](https://www.zhihu.com/equation?tex=L_%7Bo%7D%5Cleft%28p%2C+%5Comega_%7Bo%7D%5Cright%29%3D%5Cint_%7B%5COmega%5E%7B%2B%7D%7D+L_%7Bi%7D%5Cleft%28p%2C+%5Comega_%7Bi%7D%5Cright%29+f_%7Br%7D%5Cleft%28p%2C+%5Comega_%7Bi%7D%2C+%5Comega_%7Bo%7D%5Cright%29%5Cleft%28n+%5Ccdot+%5Comega_%7Bi%7D%5Cright%29+%5Cmathrm%7Bd%7D+%5Comega_%7Bi%7D+%5C%5C)

它是对光线方向![[公式]](https://www.zhihu.com/equation?tex=%5Comega_i)进行积分的，我们知道蒙特卡洛积分，是对x进行采样，且对x进行积分的，那么我们现在是对光源面积A进行采样，那么我们同样就要求光源面积 dA的积分，使得x=A。所以我们现在要做的就是**要找到dA与d![[公式]](https://www.zhihu.com/equation?tex=%5Comega_i)的关系，使d![[公式]](https://www.zhihu.com/equation?tex=%5Comega_i)用dA的形式来表示。**

![img](https://pic4.zhimg.com/v2-e2c132bd2bbd66f2781c26ce5990d94b_b.jpg)

我们按照立体角的定义：

![[公式]](https://www.zhihu.com/equation?tex=%5Cmathrm%7Bd%7D+%5Comega%3D%5Cfrac%7B%5Cmathrm%7Bd%7D+A%7D%7Br%5E%7B2%7D%7D)

所以我们需要知道当前wi方向上单位面积和两点间距离r。现已知光源的单位面积dA,已经光源法线与wi方向的夹角θ‘,那么就可以求出wi方向的单位面积为dA*cosθ’。两着色点间的距离为(x'-x)^2,因此就可以得出如图中所示的关系式。

根据dA与d![[公式]](https://www.zhihu.com/equation?tex=%5Comega_i)的关系得出如下渲染方程：

![[公式]](https://www.zhihu.com/equation?tex=%5Cbegin%7Baligned%7D+L_%7Bo%7D%5Cleft%28x%2C+%5Comega_%7Bo%7D%5Cright%29+%26%3D%5Cint_%7B%5COmega%5E%7B%2B%7D%7D+L_%7Bi%7D%5Cleft%28x%2C+%5Comega_%7Bi%7D%5Cright%29+f_%7Br%7D%5Cleft%28x%2C+%5Comega_%7Bi%7D%2C+%5Comega_%7Bo%7D%5Cright%29+%5Ccos+%5Ctheta+%5Cmathrm%7Bd%7D+%5Comega_%7Bi%7D+%5C%5C+%26%3D%5Cint_%7BA%7D+L_%7Bi%7D%5Cleft%28x%2C+%5Comega_%7Bi%7D%5Cright%29+f_%7Br%7D%5Cleft%28x%2C+%5Comega_%7Bi%7D%2C+%5Comega_%7Bo%7D%5Cright%29+%5Cfrac%7B%5Ccos+%5Ctheta+%5Ccos+%5Ctheta%5E%7B%5Cprime%7D%7D%7B%5Cleft%5C%7Cx%5E%7B%5Cprime%7D-x%5Cright%5C%7C%5E%7B2%7D%7D+%5Cmathrm%7Bd%7D+A+%5Cend%7Baligned%7D%5C%5C)

这样便成功从![[公式]](https://www.zhihu.com/equation?tex=%5Comega_i)积分转到了对光源面积A的积分，就可以利用蒙特卡洛积分对光源进行采样从而计算直接光照的积分值了，而对于间接光照，依然采用先前的方法进行光线方向的均匀采样。伪代码如下，分直接光照和间接光照两部分计算：

![img](https://pic4.zhimg.com/v2-3fb23eece40f6f50e4a9be56dddbb363_b.jpg)

可以发现，我们**现在不再是先做出一条光线 ray来判断打到的是物体还是光源来分别进行计算了，而是每次都判断着色点p的直接光照，然后再采样一个方向，发出一条光线来判断是否能够打到物体来计算间接光照。**



但是，我们知道，**不是全部着色点都存在直接光照**的，计算直接光照的时候还**需要判断光源与着色点之间是否有物体遮挡**。

**实现方法：只需从着色点x向光源采样点x’发出一条检测光线判断是否与光源之外的物体相交即可**，如下：

![img](https://pic1.zhimg.com/v2-7c17994605220a196d57e8e6cecdbb2c_b.jpg)

加上了这个判断条件后，终于，我们实现了蒙特卡洛路径追踪了。

而通过蒙特卡洛路径追踪实现的光线追踪的效果就是一个几乎正确的图像了。如下：

![image-20220725124100682](/images/notes/computer-graphics/image-20220725124100682.png)



# 十.材质与外观

**什么是材质？**

材质，是指物体看起来是什么，材质可以看成是材料和质感的结合。

而在图形学领域，**材质==BRDF**，因为 BRDF 描述了光线打到物体表面是如何被反射的，它所反射的范围是表面半球。因此，对于不同材质的物体会呈现出不同的视觉效果。

- BRDF的R指的是反射(Reflection)。
- BTDF的T指的是折射(Transmitte)。
- BRDF和BTDF统称为BSDF，这里的S指的是散射(Scatter)。

## 10.1 漫反射材质(Diffuse / Lambertian Material)

如图所示，**对于漫反射材质，光线会向着着色点表面半球的各个方向进行均匀反射。**

![image.png](https://bbs-img.huaweicloud.com/blogs/img/20220513/1652424652540234307.png)

在实现光栅化的时候，我们使用了Blinn-Phong模型的漫反射系数kd来定义各种不同的漫反射材质，而kd是通过 RGB 三个通道的颜色来定义的，即表示这种材质在不同颜色通道上反射的分量是不同的。

现在我们对这种材质进行更加准确的定义，考虑如下场景，**对于所有的入射光我们假设它都是均匀分布的，且这个物体为漫反射材质**。那么根据渲染方程：

![image.png](https://bbs-img.huaweicloud.com/blogs/img/20220513/1652424898911324604.png)

因为对于漫反射材质来说，所有出射光线的能量是相等的，因此Li是一个常数；解上述方程得出来的**漫反射材质记为BRDF=ρ/π，BRDF∈[0,1/π]**。而这个**ρ是我们定义的一个反射率(albedo)。**

> 比如当ρ=1，即漫反射的BRDF=1/π时，我们认为物体不吸收任何能量，将光线完全反射出去，此时Lo=Li。

## 10.2 Glossy material 

相对于漫反射材质来说更加光滑的材质。它形成的反射接近于镜面反射，即它相对于镜面反射方向有一定的偏移且具有多条反射光线，不是完全的镜面反射。

![image.png](https://bbs-img.huaweicloud.com/blogs/img/20220513/1652424967607866980.png)

## 10.3 deal reflective / refractive material (BSDF)

我们认为这种材质是完全光滑的，能够发生镜面反射和折射。

![image.png](https://bbs-img.huaweicloud.com/blogs/img/20220513/1652425000554931608.png)

从两幅图可以发现，玻璃材质的物体具有深蓝色颜色，发生这种现象的原因是因为光线发生折射之后，一部分光线能量在物体内部被吸收，一部分会继续折射，那么打入到人眼的光线能量就会产生变化，使得我们能够看到这个玻璃材质的物体具有丰富的颜色。因此这又印证了，**对于不同的材质，即不同的BRDF的物体，会产生不同的视觉效果。**

### 10.3.1 镜面反射的表示方法

镜面反射的可以通过相对于法线的角度(wo,wi)的点积进行计算，也可以通过方向在平面上的投影中的角度(φ0，φi)来进行计算：

![image.png](https://bbs-img.huaweicloud.com/blogs/img/20220513/1652425711310372958.png)

如上图，对于镜面反射可以有两种表示方法，分别可用 **wo= -wi +2(wi·n)n 和 φ0=(φi+π)mod(2π)**表示。

### 10.3.2 折射的表示方法

![image.png](https://bbs-img.huaweicloud.com/blogs/img/20220513/1652425772662915300.png)

若利用相对于投影平面的角度(φi,φ0)，折射角能够很容易表示: φt=φi±π。

若利用相对于平面法线的角度(θi,θt)，就需要用到**Snell's(斯奈尔)定律**对折射角，定义入射光所处介质的折射率为ni,折射光所处介质的折射率为nt，计算如下：

![image.png](https://bbs-img.huaweicloud.com/blogs/img/20220513/1652425832266461119.png)

### 10.3.3 全反射现象

![image.png](https://bbs-img.huaweicloud.com/blogs/img/20220513/1652426154310843865.png)

观察折射角的计算我们可以发现，当根号下的表达式<0时，无法对一个负数求根，则算不出折射角。

由上图可以发现，当介质之间的比例ni/nt>1，即当入射光所处的介质的折射率足够大时，光线可能就无法发生折射。

因此，当处于ni>nt的环境下时，随着入射角θi的增大，就可能使得(ni/nt)^2(1-cos^2θi)>1，即光线无法发生折射。这种现象，我们就称为**全反射现象。**

![image.png](https://bbs-img.huaweicloud.com/blogs/img/20220513/1652426371296573071.png)

如上图所示，当人在反射率更高的水中看向水面外时，当入射角高于到97.2°时，光线就无法发生折射，无法达到人的眼睛，所以我们只能看到圆锥方向的光，而其它位置时黑色的，我们无法看见。这种就是全反射现象。



## 10.4 Fresnel Reflection / Term 菲涅尔项

![image.png](https://bbs-img.huaweicloud.com/blogs/img/20220513/1652426980277844443.png)

从上图可以发现，当我们以较平行于平面法线的方向看向木板时，我们几乎看不见书本的倒影，即光线大部分发生折射穿过了木板，少部分反射到书本上。而当我们以垂直于平面法线的方向上看时(图3),我们能看到明显的倒影，即光线大部分发生反射并打到了书本。

对于这一种现象，我们可以用菲涅尔项来解释。

**菲涅尔项：描述能量被反射的占比情况，用于解释有多少光被反射，多少光被折射。**



**绝缘体材质的菲涅尔项：**

![image.png](https://bbs-img.huaweicloud.com/blogs/img/20220513/1652426712436107950.png)

可以看到，对于绝缘体材质，当光线方向与物体表面法线的夹角为0时，反射率为0，而随着夹角增大，直到以垂直于法线方向的方向射入时，反射率为1。

举例：坐公交车时，往自己的窗外看可以看得到，看前排的人的窗户，看到的却是反射出的人脸。



**金属材质的菲涅尔项:**

![image.png](https://bbs-img.huaweicloud.com/blogs/img/20220513/1652426805361751155.png)

可以看到，无论以是什么方向看，金属材质的反射率都很高，这也就是为什么以前照镜子都用银制或铜制的镜子。

> 对于菲涅尔项中的S和P，指的是光线的极化光，分别表示水平和垂直方向的极化光。而我们认为不极化的光就是两种极化光的平均值(红线)。

**如何计算菲涅尔项？**

![image.png](https://bbs-img.huaweicloud.com/blogs/img/20220513/1652426893562543080.png)

如图所示，我们先求出两个极化光的反射率，然后求平均作为不极化光的反射率，得出菲涅尔项。

因为计算方法十分复杂，所以也存在着简化的计算即Schlick's approximation：

![image.png](https://bbs-img.huaweicloud.com/blogs/img/20220513/1652426905848971922.png)

- Ro表示起始点的反射率
- θ表示入射光角度

## 10.5 Microfacet Material(微表面材质)

**Microfacet Theory 微表面理论**：

微表面理论假设物体表面由许多不同方向的微小平面组成。每一个微小平面都会根据它的法线方向在一个方向上反射光线。基于该模型，我们对物体的表面进行观察的结果可分为**远处**和**近处**两种结果。远处看到的物体表面呈现的是物体表面处无数微小平面与光照的**总作用结果**，而近处看到的物体表面呈现的是物体**真正的几何信息**。

简单讲：只要我们离得足够远，**很多微小的东西实际是看不到的，看到的是他们总体对表面的作用。**

![image.png](https://bbs-img.huaweicloud.com/blogs/img/20220513/1652427400234701001.png)

上图表示的是一个粗糙的表面，而微表面理论认为，从宏观上来看，这个表面是粗糙的，但它是一个平面，因此认为法线垂直向上。而从微观上来看，这个表面是凹凸不平的，且对每个平面来说都是完全光滑的，它们都拥有自己的法线方向，光线打到不同的表面会呈现不同的反射方向。



**光滑表面和粗糙表面的法线分布情况：**

![image.png](https://bbs-img.huaweicloud.com/blogs/img/20220513/1652428770950334597.png)

可以发现，对于不同粗糙程度的表面，具有不同的法线分布。因此，微表面理论就利用了这一性质，**利用不同物体的微表面的法线分布情况来表示不同物体表面的粗糙程度。**

而微表面理论就是利用了这种思想，来利用微表面来表示不同物体的材质。我们知道材质==BRDF，而对于BRDF，微表面理论具有如下定义：

![image.png](https://bbs-img.huaweicloud.com/blogs/img/20220513/1652428842691426164.png)

我们知道，BRDF表示的是入射方向wi沿着wo方向反射的分布情况。

而微表面理论则利用了**F(i,h),G(i,o,h),D(h)**3个函数来表示**微表面的(材质)BRDF。**

- **D(h):法线分布函数**。对于给定的入射方向i和出射方向o，我们能得出一个半程向量h。而法线分布函数就是在求微表面中有**多少比例**的法线方向等于半程向量h，因为微表面是光滑的，只有表面的法线方向=h时，才能反射到wo方向。**因此，D(h)解释了有多少比例的法线是指向半程向量h的。**
- **G(i,o,h):几何衰减函数（shadowing masking term)**。当光线较水平于表面射入时，不同微表面之间会发生遮挡关系，即在前面的微表面**遮挡**住了光线使得后面的微表面接收不到光线，并产生**阴影**。这说明对于各个微表面，还要考虑彼此间遮蔽的情况，若不考虑这个情况那么表面的亮度就会比实际上更高。**因此，G(i,o,h)解释了微平面彼此之间的阴影和遮罩关系，**使得表面亮度有了一定的修正。
- **F(i,h)：菲涅尔项，它解释了不同的入射方向wi的反射率分布情况。**

我们利用微表面理论计算得出的微表面材质(微表面BRDF)，能够渲染出更加真实的效果，如下：

![image.png](https://bbs-img.huaweicloud.com/blogs/img/20220513/1652428859798261523.png)



## 10.6 Isotropic / Anisotropic Materials (BRDFs)

**Isotropic Materials:各项同性材质**。物体的微表面的法线不存在一定的方向性，即法线方向是均匀分布的。

**Anisotropic Materials:各项异性材质。**微表面法线分布具有明确的方向性。

![image.png](https://bbs-img.huaweicloud.com/blogs/img/20220513/1652428956671545987.png)

如上图所示，一个**各向同性材质**的物体，呈现出来的是**圆形状高光项**。而当物体表面经过单方向的打磨后，如图，使得微表面的法线在竖直方向上具有相同的方向，而在水平方向上，法线方向是完全不同的，这就是**各项异性材质的物体**，就会出现**条纹状的高光项**。



**从BRDF的方向上考虑sotropic / Anisotropic Materials** ：

![image.png](https://bbs-img.huaweicloud.com/blogs/img/20220513/1652428995856987694.png)

如上图不等式表示，当θi和θr的相对方向保持不变，即(φr-φi)不变，θi和θr发生变化时：

若BRDF改变，则表明它是一个各项异性材质，除了跟相对的方位角有关外，还和绝对的方位角θi和θr有关。

若BRDF不变，则表明它是一个各项同性材质，只跟相对的方位角有关。

## 10.7 BRDF的性质

​	**1.非负性**：

![image.png](https://bbs-img.huaweicloud.com/blogs/img/20220513/1652429645317247807.png)

​	**2.线性：**可以分别考虑不同的反射分布情况后累加到一起，得到的结果是一样的，比如Blinn-Phong模型中都是每一部分别计算然后整合在一起。

![image.png](https://bbs-img.huaweicloud.com/blogs/img/20220513/1652429652179384200.png)



​	**3.可逆性：**交换入射和出射方向，BRDF结果一致。

![image.png](https://bbs-img.huaweicloud.com/blogs/img/20220513/1652429663988645881.png)

​	**4.符合能量守恒定律：**反射次数多到一定次数后得到的反射光能量收敛为0

![image.png](https://bbs-img.huaweicloud.com/blogs/img/20220513/1652429672227741555.png)

> 上图考虑的是入射光wi为1时，那么wr<=1

​	**5.各项同性/各向异性：**如果为各向同性，那么跟相对的方位角无关，可以从4维简化为3维。又由于BRDF的可逆性，得出的等式如下:

![image.png](https://bbs-img.huaweicloud.com/blogs/img/20220513/1652430038025783358.png)

**BRDF的测量**：

**为什么需要测量?**

使用提到的理论测量BRDF并不准确。

**测量方法：**

枚举所有情况，即列举出摄像机和光源的所有入射出射方向,即(θi,φi)*(θr,φr)，四维计算，复杂度高。

这样暴力枚举效率低下，我们可以利用BRDF的性质进行优化：

- 若为各向同性材质，那么可以将4维计算简化为3维的计算。
- 根据BRDF可逆性，那么只要测出一半的结果即可。
- 设计更为巧妙的计算方式，比如只计算部分的BRDF，剩下的BRDF通过求出来的BRDF猜测出来。




