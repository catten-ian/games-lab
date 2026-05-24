# 🎮 Games Lab

游戏实验室 - 包含多个有趣的Web游戏项目

## 🎯 项目列表

### 1. RPS Arena - 霓虹对战系统
**路径**: `/rps/`  
**在线体验**: https://www.catten.cyou/games/rps/

一个基于Kaggle竞赛冠军算法的石头剪刀布AI对战游戏。

#### ✨ 特色功能
- 🤖 **智能AI对手**: 基于Multi-Armed Bandit + Dirichlet Distribution的多策略集成
- 📊 **实时统计**: 显示胜率、对战历史、AI策略分析
- 🎨 **霓虹风格UI**: 科技感十足的视觉设计
- 💾 **持久化历史**: AI会学习你的出招模式

#### 🧠 AI算法
采用Kaggle RPS竞赛冠军算法，包含以下策略：

**基础策略**
- `FrequencyAgent`: 统计最常出的招
- `MarkovAgent`: 基于马尔可夫链预测
- `PatternAgent`: 检测出招模式
- `AntiPatternAgent`: 反模式策略

**高级策略**
- `CycleAgent` / `AntiCycleAgent`: 循环/反循环策略
- `SequenceAgent`: 序列预测
- `NGramAgent`: N-gram语言模型

**针对性策略**（基于145局真实对局数据优化）
- `WinStreakAgent`: 预测玩家赢后继续出同样的招
- `RepeatDetectorAgent`: 检测并反击重复出招模式（P->P, S->S）
- `AdaptiveCounterAgent`: 自适应综合策略

#### 📈 性能数据
基于真实对局分析：
- 玩家最常用出招: P (59次), S (52次), R (34次)
- 玩家赢后行为: 继续出P/S的概率74%
- 重复出招模式: P->P (38次), S->S (29次)

---

### 2. Finger Game - 手指猜数游戏
**路径**: `/finger/`  
**在线体验**: https://www.catten.cyou/games/finger/

经典的手指猜数对战游戏。

---

## 🛠️ 技术栈

- **前端**: HTML5, CSS3, JavaScript (ES6+)
- **AI算法**: Multi-Armed Bandit, Markov Chain, N-gram
- **样式**: 霓虹风格设计
- **数据持久化**: LocalStorage

## 📦 项目结构

```
games-lab/
├── rps/                      # 石头剪刀布游戏
│   ├── index.html           # 游戏主页面
│   ├── kaggle-champion.js   # AI算法核心
│   ├── iocaine-powder.js    # 备用AI算法
│   ├── rps-ai.js            # 简化版AI
│   ├── log-api.php          # 对局记录API
│   ├── logs/                # 对局数据
│   │   ├── game_log.json    # 详细对局记录
│   │   └── stats.json       # 统计数据
│   └── images/              # 游戏资源
│       ├── rock.svg
│       ├── paper.svg
│       ├── scissors.svg
│       └── question.svg
├── finger/                   # 手指猜数游戏
│   ├── index.html
│   ├── finger-ai.js
│   └── ai-worker.v2.js
├── index.html                # 游戏列表页
└── README.md                 # 本文档
```

## 🎮 如何游玩

### RPS Arena
1. 访问 https://www.catten.cyou/games/rps/
2. 点击石头🪨、布📄或剪刀✂️按钮
3. 观察AI的出招和结果
4. 尝试找出AI的弱点并获胜！
5. AI会学习你的模式，越玩越强

### Finger Game
1. 访问 https://www.catten.cyou/games/finger/
2. 按照游戏提示进行操作

## 🤖 AI算法详解

### Multi-Armed Bandit 策略选择
AI使用MAB算法动态选择最优策略：
- **探索率 (ε)**: 5% - 随机尝试新策略
- **衰减率 (α)**: 0.95 - 保留历史信息
- **策略性能追踪**: 记录每个策略的胜负情况

### 核心创新
1. **多策略集成**: 13种不同的预测策略
2. **自适应权重**: 根据表现动态调整策略权重
3. **持久化学习**: AI会记住你的出招习惯
4. **针对性优化**: 基于真实数据训练的专项策略

## 📊 数据分析

游戏会自动记录对局数据到 `rps/logs/`：
- `game_log.json`: 每局详细信息（玩家出招、AI出招、结果、使用的策略）
- `stats.json`: 聚合统计（总对局数、胜率、出招分布等）

## 🔧 部署

### 服务器要求
- Web服务器 (Nginx/Caddy/Apache)
- PHP 7.4+ (用于日志记录API)

### 部署步骤
```bash
# 1. 克隆仓库
git clone https://github.com/catten-ian/games-lab.git

# 2. 配置Web服务器
# 将games-lab目录指向 /games/ 路径

# 3. 设置权限
chmod -R 755 games-lab/
chmod -R 777 games-lab/rps/logs/

# 4. 访问游戏
# https://your-domain.com/games/rps/
```

## 📝 更新日志

### 2026-05-24
- ✨ 新增WinStreakAgent、RepeatDetectorAgent、AdaptiveCounterAgent三大策略
- 🎯 基于真实对局数据优化AI算法
- 📊 增强性能追踪和策略选择机制
- 🐛 修复类名不匹配问题 (KaggleChampionAI -> KaggleChampion)

### 2026-05-22
- 🎉 初始版本发布
- 🤖 实现Kaggle冠军算法
- 🎨 霓虹风格UI设计

## 🤝 贡献

欢迎提交Issue和Pull Request！

## 📄 许可证

MIT License

## 👤 作者

**catten** (catten-ian)
- GitHub: https://github.com/catten-ian
- Website: https://www.catten.cyou

---

⭐ 如果你觉得有趣，欢迎Star！
