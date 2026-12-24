# personalgame

在浏览器里直接玩的小游戏合集。

## 🎓 Campus Explorer（`campus/`）

一张可以放大、旋转、到处走的 3D 欧式城市校园地图，灵感来自 TUM Campus Heilbronn（Bildungscampus）、Bocconi Milano 和 University of Auckland。

- **布局**：按手绘地图重建。Neckar 河在西侧，四线铁路斜穿校园，校园内没有机动车道，原来的路都改成了共享步道 / 自行车道，东南角是 Albert-Park 和小溪
- **Mensa**：照 Auer Weber 设计的真实 Mensa（2020）重做：斜向通道分开两片可步行的草坡，主草坡内的玻璃庭院通到地下用餐层，广场上可看见薄檐下的弧形玻璃和临窗餐位。两片草坡的平面轮廓按建筑师公开图册拟合，高度按照片估算
- **建筑**：Klinker 红砖柱和整面落地玻璃（Bildungscampus 风格），白色穿孔金属网的商学院，哥特复兴钟楼和回廊庭院，顶层泳池体育中心，六层落地玻璃幕墙的 LIV 图书馆（中庭、临窗阅读桌、遮阳百叶和夜间阅读灯），红砖研究塔顶部是 Selected 精英项目专属楼层
- **Campusbrücke**：全校唯一跨越铁路的人行桥，按 Google 地图上真实的 Heilbronn Campusbrücke 测量复刻：长度、弯道半径与转角、以及和铁轨的相对位置都按比例一致（以 4.25 m 轨道间距为比例尺；铁路为四条轨道）。北端是穿孔玻璃电梯塔（可以坐电梯上下），南端一段短楼梯
- **玩法**：WASD 或点地面移动（A* 自动寻路，过铁路会自动坐电梯走桥）；纯探索，没有计分：从地点列表或标签挑地方，看介绍、走过去或近看
- **座椅**：沿路和河边的长椅、草坪上的野餐木桌、长木桌、围树座椅和木躺椅，桌上有书、电脑和咖啡；北广场的长桌在冬季让位给圣诞市场
- **功能**：昼夜切换、高画质（GTAO 环境光遮蔽）和流畅模式、小地图、钟楼登顶看全景，钟面显示真实时间

手绘总平面图：[`campus/campus-map.png`](campus/campus-map.png)

纯静态页面，Three.js 从 CDN 加载，不需要构建。本地预览：

```bash
python3 -m http.server
# 打开 http://localhost:8000/campus/
```



游戏入口页：https://ruoyaoyan.github.io/personalgame/
校园地图：https://ruoyaoyan.github.io/personalgame/campus/

### 四季与圣诞市场

点季节按钮选择，或按 `X` 依次切换，选择会记住；第一次打开时按当天日期决定（3–5 月春、6–8 月夏、9 月–11 月 23 日秋，其余冬）。也可以用链接指定：[春](https://ruoyaoyan.github.io/personalgame/campus/?season=spring) · [夏](https://ruoyaoyan.github.io/personalgame/campus/?season=summer) · [秋](https://ruoyaoyan.github.io/personalgame/campus/?season=autumn) · [冬](https://ruoyaoyan.github.io/personalgame/campus/?season=winter)。

- **春天**：成片的樱花树，花瓣飘落、铺在地上，其余的树是新绿
- **秋天**：阔叶树变成红、橙、金三色枫树，枫叶飘落、铺在地上，阳光更暖
- **圣诞市场**：在北广场，十二间木屋、14 米圣诞树、会转的圣诞金字塔和旋转木马、灯串、火盆和站桌
- **雪**：只落在朝上且露天的面，屋檐、回廊和桥下没有积雪，常走的路上雪更薄；落叶树换成枝干，花坛和喷泉水柱收起

下面几张是游戏实时画面（高画质模式）：

| | |
|---|---|
| ![春天](campus/review/spring.jpg) | ![秋天](campus/review/autumn.jpg) |
| ![冬季白天](campus/review/winter-day.jpg) | ![冬季夜晚](campus/review/winter-night.jpg) |

### 建模、材质与光照

- **精细建模**：带窗花、滴水石和铅条玻璃的哥特窗，扶壁、檐口、屋脊、老虎窗和尖塔小塔；屋顶设备、太阳能板、长椅、花坛、啤酒桌等都是几何体，近处的树有真实的枝干和叶片。大量重复的构件用实例化绘制，并按距离切换精度（`campus/js/lod.js`）
- **PBR 材质**：15 套 [Poly Haven](https://polyhaven.com) 扫描材质（CC0），基础色、粗糙度、法线（OpenGL）和高度分别连接，纹理按素材标注的真实尺寸（米）平铺；石材漫反射、金属高光、织物绒光分开处理。游戏先加载 1K，走近后在桌面端换成 2K（KTX2 压缩），4K 原图只用于离线渲染，不放进仓库
- **Cycles**：地面环境光遮蔽由 Cycles 烘焙后供游戏实时使用；下面的效果图是同一场景用 Cycles 路径追踪、斜射阳光离线渲染的，**不是游戏实时画面**

| | |
|---|---|
| ![钟楼](campus/review/cycles-clocktower.jpg) | ![回廊](campus/review/cycles-cloister.jpg) |
| ![公园](campus/review/cycles-park.jpg) | ![啤酒花园](campus/review/cycles-biergarten.jpg) |
| ![研究塔](campus/review/cycles-brick.jpg) | ![俯瞰](campus/review/cycles-aerial.jpg) |

<details><summary>使用的 Poly Haven 材质</summary>

[Brick Wall 10](https://polyhaven.com/a/brick_wall_10) · [Sandstone Blocks 08](https://polyhaven.com/a/sandstone_blocks_08) · [Beige Wall 001](https://polyhaven.com/a/beige_wall_001) · [Concrete Wall 001](https://polyhaven.com/a/concrete_wall_001) · [Roof Slates 02](https://polyhaven.com/a/roof_slates_02) · [Concrete Pavement 02](https://polyhaven.com/a/concrete_pavement_02) · [Concrete Tiles 02](https://polyhaven.com/a/concrete_tiles_02) · [Grass Ground](https://polyhaven.com/a/grass_ground) · [Gravel Floor 02](https://polyhaven.com/a/gravel_floor_02) · [Clean Asphalt](https://polyhaven.com/a/clean_asphalt) · [Bark Brown 02](https://polyhaven.com/a/bark_brown_02) · [Oak Veneer 01](https://polyhaven.com/a/oak_veneer_01) · [Hinoki Planks](https://polyhaven.com/a/hinoki_planks) · [Cotton Jersey](https://polyhaven.com/a/cotton_jersey) · [Metal Plate 02](https://polyhaven.com/a/metal_plate_02)

作者：Charlotte Baglioni、Dimitrios Savva、Rico Cilliers、Rob Tuytel、Jenelle van Heerden、colormass。
</details>

重新生成素材（只在改材质或场景时需要；玩游戏不需要）：

```bash
python3 tools/campus/fetch_polyhaven.py textures        # 下载 4K 原图
node tools/campus/build_textures.mjs textures           # 压成 KTX2（需要 sharp、ktx2-encoder）
node tools/campus/export_scene.js export                # 导出场景（需要 playwright、three@0.160.0）
python3 tools/campus/cycles_campus.py ao export ao.png  # 烘焙地面 AO（需要 bpy）
python3 tools/campus/cycles_campus.py render export textures out.jpg clocktower 1600x900 72
```

LIV 玻璃反射取自游戏内广场。
