---
title: 计算机图形学（1/6）变换矩阵与视图变换
published: 2026-03-16T23:56:00+08:00
tags:
  - 图形学
  - 线性代数
  - 变换矩阵
  - 视图变换
  - 投影变换
category: 图形学
---

# 	一.基础的变换矩阵

> **变换矩阵 (Transformation Marices) 在图形学中十分重要，一切物体的缩放，旋转，位移，都可以通过变换矩阵作用得到。同时在投影 (projection) 变换的时候也有很多应用。**

## 1. 2D线性变换

> 线性变换的概念：矩阵  * 旧的向量坐标 = 新的向量坐标 ( M *  X =  X` ），如下举例

![preview](https://pic3.zhimg.com/v2-77a600e840219b009bf2794b036abeda_r.jpg)

### 	1.1 2D缩放矩阵**(scaling)**

​		缩放变换是一种沿着**坐标轴作用**的变换，定义如下:

![preview](https://pic3.zhimg.com/v2-16842975180c18b4fe8750f88e45d116_r.jpg)

新的坐标变换成如下形式：

![image-20220618164508939](/images/notes/computer-graphics/image-20220618164508939.png)



![img](https://pic4.zhimg.com/80/v2-b1a9d665cece63d7e984936641b7ebab_720w.jpg)

​	如上图举例，x轴方向上的值变为原先的0.5倍，y轴方向上的值变为原先的1.5倍。即x'=0.5x ;   y'=1.5y ; 

### 	**1.2 2D剪切矩阵(shearing)**

shear变换直观理解就是把物体一边固定，然后拉另外一边，定义如下:

![preview](https://pic1.zhimg.com/v2-62c28b5a5e4a26cda18d92312ff89f80_r.jpg)

若对x进行剪切： X'=X+ s*Y; Y'=Y; 即X会根据Y发生线性变换，而Y保持不变。

若对y进行剪切： X'=X; Y'=s*X+Y; 即X保持不变，Y根据X发生线性变换。

分别对应了向"拉伸"x轴，和"拉伸"y轴 直观理解见如下两图:

![img](https://pic2.zhimg.com/80/v2-f4aa66cbabade26576291e780feca4f9_720w.jpg)

![img](https://pic1.zhimg.com/80/v2-aa233efa70a9bae5152b33da75934f3c_720w.jpg)

### 	1.3 2D旋转矩阵(rotation)

> **旋转矩阵默认为表示为逆时针，以原点为轴进行旋转。**

2D旋转矩阵的定义如下：

![preview](https://pic3.zhimg.com/v2-3e6b1102bc3029495d411d4e09e6e8ee_r.jpg)

若相对原点旋转45度，即rotate(45°)，效果如下：

![img](https://pic2.zhimg.com/80/v2-a46dafc052b4e363775e98dadf53a049_720w.jpg)

## 2. 3D线性变换

> 3D的变换和2D的类似，只需注意旋转部分

### 	2.1 3D的缩放矩阵

![img](https://pic3.zhimg.com/80/v2-74f76e847ed60c6ad125ec5a0207be22_720w.jpg)

### 	2.2 3D的剪切矩阵

![img](https://pic1.zhimg.com/80/v2-0f56ba3e4cad1d50e2346deba5de910c_720w.jpg)

### 	2.3 3D的旋转矩阵

绕Z轴旋转（2D的旋转其实都可看成是绕Z轴的旋转，Z轴上的值保持不变）。

X和Y的矩阵部分跟2D旋转一样。

![img](https://pic1.zhimg.com/80/v2-4640de4464fe8a2c6909767a999f4bfc_720w.jpg)

绕X轴旋转，X轴上的值保持不变。

**Y和Z可以看成2D旋转中的X和Y**，所以Y和Z的矩阵部分跟2D旋转一样。

![img](https://pic3.zhimg.com/80/v2-4a78406b5500581b26cd059d62405e9e_720w.jpg)

绕Y轴旋转，即Y轴保持不变，让Z轴转向X轴。

想象成2D旋转的话，就是Z轴对应二维的X轴，X轴对应二维的Y轴，所以X和Z的矩阵部分跟二维旋转是反过来的。

也可以理解成，是X轴转向Z轴（此时X对应二维旋转中的X，Z对应Y），但是为顺时针旋转，旋转角度为-θ，又因为**旋转矩阵是正交矩阵，即逆矩阵等于转置矩阵**，所以下图的X和Z的矩阵部分用的便是2D旋转矩阵的逆矩阵形式。

![img](https://pic4.zhimg.com/80/v2-7076a6893b79757212510a74d5c7b4ff_720w.jpg)

### 2.4绕任意轴进行旋转

我们拥有的只有绕x,y,z轴旋转的旋转矩阵。

所以要实现绕任意轴u的旋转，需要先以这个轴建立一个坐标系(u,w,v)，将坐标系(u,w,v)旋转到原坐标系（x,y,z)，然后利用标准的旋转矩阵进行旋转，最后还要记得把坐标系（u,w,v）旋转回原来的位置。

**若任意轴u对齐的轴为x轴**，那么用矩阵表示这个任意轴的旋转如下：

![[公式]](https://www.zhihu.com/equation?tex=R1RxR1%5ET+%2A+%28x%2Cy%2Cz%29%5ET)

> **R1矩阵=(u,w,v)；u,w,v表示的是3个坐标轴的向量。**

换成矩阵形式如下：

![img](https://pic1.zhimg.com/80/v2-5eb27f770111845edcfd11a232885010_720w.jpg)





所以，要实现绕任意轴旋转，需要把形式转变为绕x,y,z轴进行旋转，然后根据标准的旋转矩阵求出绕任意轴旋转的结果。

![image-20220618182720104](/images/notes/computer-graphics/image-20220618182720104.png)

除了上述方法外，还可以使用罗德里格旋转公式（Rodrigues rotation formula）作为变换矩阵进行计算。

它用来计算三维空间中，一个向量**绕旋转轴n旋转给定角度α**以后得到的新向量：

![image-20220618183120342](/images/notes/computer-graphics/image-20220618183120342.png)

## 3. 仿射变换

通过齐次坐标的形式，将位移与rotation，scaling，shearing结合在一起的变换，称为仿射变换。

**二维形式如下：**

![image-20220618190356461](/images/notes/computer-graphics/image-20220618190356461.png)

### 	3.1齐次坐标

先看看位移的简单定义：

![img](https://pic3.zhimg.com/80/v2-83526743b18e13e5cced75b9bfae4c26_720w.jpg)

若换成矩阵形式，只能表示为如下形式：

![image-20220618183837898](/images/notes/computer-graphics/image-20220618183837898.png)

若用以上形式，位移并不是一个线性变换（线性变化：X'=MX）。

为了让位移跟其它变换达成一样的线性变换的效果，引入了齐次坐标（将n维的向量用n+1维的向量表示）

二维坐标就表示成如下形式。

![image-20220618184918332](/images/notes/computer-graphics/image-20220618184918332.png)

若权重w=1，则表示为一个点。

若权重w=0，则表示为一个向量。

通过权重，能够清晰理解如下形式。

**向量+向量=向量；（w'=w1+w2=0+0=0）**

**点-点=向量，表示从减去的点指向被减去的点的一个向量。（w'=w1-w2=1-1=0）**

**点+向量=点，一个点向着该向量的方向移动一段距离。（ w'=w1+w2=1+0=1)**

**点+点=中点，表示两点间的中点。（w'=w1+w2=1+1=2, (x,y,w)T=(x/w,y/w,1)T=(x/2,y/2,1)T  ）**



被叫做齐次坐标的原因：**因为多个齐次坐标可以表示成同一个欧式坐标**。

如下图所示，总共有3个齐次坐标，但是除去对应的乘数a后，最终转换成的欧式坐标点是同一个点(1,2,1)。



![img](https://pic3.zhimg.com/80/v2-25456397f836195a27efbd4e2d9a397e_720w.jpg)

### 3.2位移

有了齐次坐标，位移变换矩阵就可以表示成如下形式：

二维位移：

![image-20220618192826335](/images/notes/computer-graphics/image-20220618192826335.png)

三维位移：

![image-20220618193003678](/images/notes/computer-graphics/image-20220618193003678.png)



### 3.3 缩放

二维：

![image-20220618192911861](/images/notes/computer-graphics/image-20220618192911861.png)

三维：

![image-20220618193020407](/images/notes/computer-graphics/image-20220618193020407.png)

### 3.4 旋转

二维：

![image-20220618192917391](/images/notes/computer-graphics/image-20220618192917391.png)

旋转：

![image-20220618193051477](/images/notes/computer-graphics/image-20220618193051477.png)

## 4.组合变换

![image-20220618191030853](/images/notes/computer-graphics/image-20220618191030853.png)

![image-20220618191044095](/images/notes/computer-graphics/image-20220618191044095.png)

如上两图所示，同样都是位移1个单位和旋转45°的操作，即相同的变换进行不同的组合，表现出来的形式是不同的。

同时也表示，矩阵是不符合交换律的，即

![image-20220618191323782](/images/notes/computer-graphics/image-20220618191323782.png)

像这种组合的变换可以表示成如下形式，**操作顺序从右到左**

![image-20220618191433680](/images/notes/computer-graphics/image-20220618191433680.png)

而这多个变换操作 A1,A2,...可以把它们组合成一个矩阵，表示成 X’= M* X。

所以用矩阵来表达变换，一个矩阵可以表示成许多个简单的变换，即可以表示成一个十分复杂的变换。

## 5.分解变换

我们知道，一个2D的旋转矩阵表示的是沿着坐标原点的旋转，并不能用于绕其它坐标点进行旋转的情况。

为了实现旋转，就需要我们分解这个复杂的变换。

![image-20220618192017919](/images/notes/computer-graphics/image-20220618192017919.png)

![image-20220618192202726](/images/notes/computer-graphics/image-20220618192202726.png)

上图所示，时钟要绕着黑点进行旋转，我们可以先将图形平移到原点，然后使用标准的旋转矩阵，最后再按照第一次平移进行逆平移，最后实现绕其它坐标点进行旋转的情况。



# 二.视图变换(Viewing Transformation）

我们可以这样来描述视图变换的任务：将虚拟世界中以（x,y,z)为坐标的物体变换到 以一个个像素位置(x,y) 来表示的屏幕坐标系之中(2维)，这确实是一个较为复杂的过程，但是整个过程可以被细分为如下几个步骤：

1. 模型变换**(Modeling Tranformation)**：将场景中的物体变换调整到目标位置。
2. 摄像机变换**(Camera Tranformation)**：调整摄像机的朝向以及它的向上方向（若向上方向为正上方则图片为正的，斜向上图片就是斜的。）
3. 投影变换**(projection tranformation)**：以摄像机位置为原点建立坐标系，进行平行投影或透视投影，将三维空间投影到二维空间（范围：**[-1,1]^2**）上。
4. 视口变换**(viewport transformation)**：将标准平面映射到屏幕分辨率范围之内，即[-1,1]^2![[公式]](https://www.zhihu.com/equation?tex=%5Crightarrow)[0,width]\*[0,height], 其中width和height指屏幕分辨率大小。

![img](https://pic2.zhimg.com/80/v2-30da233abacca39a4cf87c28ed8e3e75_720w.jpg)

## 2.1模型变换

​	利用基础的变换矩阵将世界当中的物体调整至我们想要的地方(旋转，平移，缩放)，即将物体坐标变换到世界坐标

## 2.2**摄像机变换**

1. 先设置摄像机所看的方向和它的向上方向。
2. 然后把摄像机和看到的物体看成一个整体一起做移动，将摄像机移动到坐标系的原点位置，并把朝向旋转到-z轴，向上方向为y轴。得到物体相对于摄像机的坐标。
3. 因为进行相对运动，所以摄像机排到的物体是保持相对不动的，得到的图片不会发生变化。
4. 进行摄像机变换有利于后续的操作。

因此，摄像机变换的核心问题就是将以摄像机的坐标系与原世界坐标系重合。可以先做如下定义：

**相机或眼睛位置 (eye postion) e**

**观察方向 (gaze postion) g**

**视点正上方向 (view-up vector ) t**

然后进行下述的操作即可。

1. 将位置**e**位移到坐标原点(orgin)
2. 旋转 g轴到 -Z轴,t轴和（g×t）轴也会旋转到对应的 Y轴和X轴。

写成矩阵形式如下：

​	![image-20220619003241995](/images/notes/computer-graphics/image-20220619003241995.png)

![image-20220619003250016](/images/notes/computer-graphics/image-20220619003250016.png)

要求((g×t),t,g)旋转到(x,y,z)的旋转矩阵不太好直接写出，但是,x,y,z轴坐标我们知道是(1,0,0),(0,1,0),(0,0,1)的形式，能够容易推出(x,y,z)旋转到(g,t,(g×t))的旋转矩阵，如下，利用已知的g,t,(g×t)的坐标值作出旋转矩阵。

![image-20220619003518090](/images/notes/computer-graphics/image-20220619003518090.png)

然后通过其逆矩阵便是((g×t),t,g)旋转到(x,y,z)的旋转矩阵，摄像机变换矩阵如下所示：

![img](https://pic2.zhimg.com/80/v2-19c7663683167b52c01543c2e7baa6a5_720w.jpg)

## 2.3投影变换**(projection tranformation)**

投影就是把空间中的物体投射到某个平面的影像，这样就把3D场景转换为为了2D平面图像。

投影的方式一般分为正交投影、透视投影两种，透视投影可以产生近大远小的效果，就和人类观察世界的方式类似；而正交投影是一种平行投影，类似用一束平行光把物体的影像垂直地投射到地面上。

![image-20220619155431768](/images/notes/computer-graphics/image-20220619155431768.png)



### 	2.3.1正交投影变换**(Orthographic Projection Transformation)**

在计算机图形学中，为了节省计算资源，会定义一个可视空间，只有可视空间内的物体才需要进行绘制。



正交投影定义的可视空间是一个盒状可视空间，由上下左右裁切面以及近裁切面、远裁切面组成，因为所摄像机所看方向为-Z，所以近切面的坐标值大，远切面的坐标值小。

![img](https://pic2.zhimg.com/80/v2-7f7b17cfb64e4b0c8f7a03d6420027bd_720w.jpg)

正交投影的概念就是把摄像机想象成位于一个无穷远的点，这时所有光束都以平行传播的方式投射到物体上(所以为盒体的可视空间)， 远的物体(远切面)和近的物体（近切面）都是一样大的，物体的大小不会发生变化，坐标的相对位置都不会改变。



正交投影变换的目的：将可视空间变换到一个[-1,1]^3的空间（方便计算）中，其中x,y坐标表示的图形便是投影结果，保留Z是为了之后的遮挡测试。

![image-20220619161436880](/images/notes/computer-graphics/image-20220619161436880.png)

如何进行正交投影变换：

1. 将可视空间的中心移动到坐标系的原点位置。
2. 将空间的长度都缩放成 2。

![image-20220619161850693](/images/notes/computer-graphics/image-20220619161850693.png)

两矩阵组合后如下：

![img](https://pic3.zhimg.com/80/v2-2d702e8622fba68e4e3803237ec9e706_720w.jpg)



### 2.3.2透视投影变换**(Perspective Projection Transformation)**

透视投影就是最类似人眼所看东西的方式，遵循近大远小，如果说正交投影都是水平光线，那么透视投影则是一个锥形光线，而起点则为摄像机所处的点。



原本平行的物体，经过透视投影后就不再平行了，两条原本的平行线之间会有一个交点。

![image-20220619163905719](/images/notes/computer-graphics/image-20220619163905719.png)

![img](https://pic1.zhimg.com/80/v2-9eb78358706fb90876fd2f6831d61454_720w.jpg)

**如何定义上图的椎体或长方体呢？**

​	拿椎体举例，我们事先先**定义n，f值**，即远近平面的距离我们是知道的，然后定义摄像机**垂直的可视角度(vertical field-of-view(for Y) )**和一个**aspect ratio宽高比**。

![image-20220620171216266](/images/notes/computer-graphics/image-20220620171216266.png)



通过这些定义，推出 l,r,b,t的值。

![image-20220620171239668](/images/notes/computer-graphics/image-20220620171239668.png)

根据右边两个公式，可以得出上切面t=t,下切面b=-t, 右切面 r=r,做切面 l=-r;



**如何进行透视投影变换：**

1. 将锥形体的可视空间压扁成一个盒体，就如同正交投影的可视空间。
2. 然后通过正交投影变换，将可视空间变换到[-1,1]^3的空间中。

沿着 -X轴方向看，得到的图形如下所示：

![img](https://pic1.zhimg.com/80/v2-1bc88c0f6d01fdcdfe32ae3d51f585b4_720w.jpg)

**为了将椎体压扁成盒体，需要将远切面的x，y的值变换成近切面的x',y'值。**

可见，图中的两个三角形是相似的，根据相似三角形的定义,可以得出如下关系：

![image-20220619165324114](/images/notes/computer-graphics/image-20220619165324114.png)

所以，我们知道了变换后x,y的目标值，可以得出下列公式。

因为z进行变换后得到的值是未知的，先用unknown表示。

又因为齐次坐标对于一个乘数a是不会改变齐次坐标表示的点的，将x,y,z,1都乘上z后，表示的点不变。

![img](https://pic1.zhimg.com/80/v2-a28df2ffb4eea8a7973c678dd52756e4_720w.jpg)

即表示为：

![img](https://pic3.zhimg.com/80/v2-a5b70c8011a4f7ab189b9d9941dbeb5e_720w.jpg)

因为x,y的新坐标值是固定的，所以可以把前两行矩阵表示出来了，用齐次坐标表示如下：

![img](https://pic1.zhimg.com/80/v2-92be32d1f59308e43dc0cd3143f46af8_720w.jpg)

**如何确定第三行的值？**

根据变换的结果，会有两个特征体现：

1. 对于处于近切面的坐标点，其x,y,z值在经过变换后，**值保持不变**。
2. 对于处于远切面的坐标点，其x,y值经过了压扁，但是**z的值是保持不变的**，特别的，对于**远切面的中心点，其x,y值也是保持不变**。（对于处于两切面间的坐标点，其z值是会减小的。注：z值越小，距离摄像机越远）

利用第一个特征，设近切面上的点z轴的值为n，利用齐次坐标的性质，近切面上的坐标点可以表示成如下形式：

![image-20220619170526143](/images/notes/computer-graphics/image-20220619170526143.png)

此时，第三行第一列的元素为n^2，此时变换矩阵的第三行就可以求出为（0,0,A,B),因为该元素的大小跟x,y无关，可以缺点矩阵前两个值为0，后两个值仍未确定。

![image-20220619170903020](/images/notes/computer-graphics/image-20220619170903020.png)

根据上述矩阵，未知量A,B可以表示成：

![image-20220619171057452](/images/notes/computer-graphics/image-20220619171057452.png)

然后利用第二个特征，设远切面的z轴值为f，那么远切面的中心点可以表示成：

![image-20220619171405811](/images/notes/computer-graphics/image-20220619171405811.png)

通过下述两个方程式，求出两个位置变量A，B

![[公式]](https://www.zhihu.com/equation?tex=An+%2B+B+%3D+n%5E2)

![[公式]](https://www.zhihu.com/equation?tex=Af+%2B+B+%3D+f%5E2)

容易解出![[公式]](https://www.zhihu.com/equation?tex=A+%3D+n+%2B+f), ![[公式]](https://www.zhihu.com/equation?tex=B+%3D+-nf)。

得出最后变换矩阵为

![img](https://pic4.zhimg.com/80/v2-6fb3460df4352466c0a5e6df92190e87_720w.jpg)

通过该变换矩阵变成正交投影的形式后，直接**使用定义的正交投影矩阵**即可完成最后一步，实现透视投影变换。如下

![image-20220619171915313](/images/notes/computer-graphics/image-20220619171915313.png)

计算结果如下：

![img](https://pic4.zhimg.com/80/v2-f7dfa75940aee675599d1ddbca73ed63_720w.jpg)

## 2.4视口变换**(viewport transformation)**

视口变换就是将[-1,1]^2的空间映射到屏幕空间

![[公式]](https://www.zhihu.com/equation?tex=%5B-1%2C1%5D%5E2%5Crightarrow%5B0%2Cwidth%5D%2A%5B0%2Cheight%5D%2C)

1. 将[-1,-1]^2图形的顶点移动到坐标原点[0,0]。
2. 然后将长度缩放成[width,height]。

![image-20220619173425869](/images/notes/computer-graphics/image-20220619173425869.png)

至此历经上述4个变换，我们就已经成功的把游戏世界的任意可视物体从三维变换成了二维图形并且处于屏幕范围内了。

**总结：变换 ![[公式]](https://www.zhihu.com/equation?tex=%5Clarge%7BM+%3D+M_%7Bview%7DM_%7Bper%7DM_%7Bcam%7DM_%7Bmodel%7D%7D)**




