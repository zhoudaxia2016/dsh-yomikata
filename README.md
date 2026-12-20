# Yomikata

日语精读工具链：`yomikata` skill 把日语原文解析成 Yomikata v1 JSON，DSH 渲染插件把回复里的 `yomikata` 围栏显示成可交互的精读卡片。插件包和 skill 现在共用一个根目录。

## 目录

```text
package.json               # DSH bundle 清单（engines.dsh >= 0.3.0-rc.4）
cordis.patch.yml           # 插入 Host 行 yomikata
index.js                   # Host 空入口
client.js                  # 围栏渲染器（conversation.chat.markdown.fence / key yomikata）
styles.css                 # 渲染器样式源文件
build-css.mjs              # 把 styles.css 同步进 client.js
icon.svg
locale/                    # Plugin Manager 的 en/zh 元数据
skills/yomikata/
  SKILL.md                 # agent 指令：环境检查、运行脚本、填写语言字段
  scripts/build_yomikata.py
  yomikata_tokens/
    core.py                # 分句、注音、组词、Builder、流式部分解析
    data.py                # 词性/活用标签、接续表、读音覆盖、数词表
```

## 分词器

需要 Python 3.10+ 和两个外部包（不随仓库分发）：

```powershell
python -m pip install "sudachipy==0.7.0" "sudachidict_core==20261015"
```

也可以直接使用 skill：它先检查 Python 和这两个包，缺失时通过 `ask_user_question` 询问是否代装，得到同意才执行 pip。没有 Python 时只提示用户自行安装，不代装。

手动运行：

```powershell
python .\skills\yomikata\scripts\build_yomikata.py article.txt -o out.json --stats
```

- 输入是 UTF-8 文本；省略输入路径或传 `-` 从 stdin 读取。
- `-o out.json` 输出路径（默认 stdout）；`--stats` 输出计数；`--check` 做结构校验，失败退出 1。
- `--no-sudachi` 只分句不切词；`--language zh-CN` 指定 `translationLanguage`。
- 输出是 skeleton：`paragraphs`、`sentences`、`tokens`（含 `ruby`、`inflection`）、`words`（含 `lemma`、`reading`、`pos`、`verbClass`）已填好；`title`、`summary`、`translation`、`meaning` 留给模型。
- SudachiPy（sudachi.rs 的 Python 绑定）只作为库调用；核心逻辑是本项目的 `yomikata_tokens/core.py`。

## 渲染插件

插件包就是本目录，已在当前 DSH `0.3.0-rc.4` 的 desktop profile 中安装为本地链接。使用：让模型按 skill 输出 `yomikata` 围栏，插件会自动替换为卡片。

功能：

- 假名注音（ruby）按汉字块显示，可开关
- 每句译文、语法说明、标题、summary、level 徽标
- 悬停/聚焦单词显示词卡：原形、读音、词性、动词分类、活用、释义、备注
- 点按锁定词卡；点卡片外或 Esc 关闭
- 「词汇 N」按词性分组；点击词条跳回原文首次出现处
- 保留原始段落；流式输出时逐句渲染
- 无效 JSON 或 `schemaVersion` 不为 1 时回退原文
- 使用 DSH 主题变量和内容字号变量

### 样式文件

`styles.css` 是样式源文件。DSH 的动态 client bundle 没有原始 CSS 资源路由，所以 CSS 在构建时由 `build-css.mjs` 内联进 `client.js` 的 `YOMIKATA_CSS` 标记块：

```powershell
node build-css.mjs
```

修改 `styles.css` 后运行一次即可。不要直接改 `client.js` 里的生成块。

### 安装 / 重载

当前安装为指向本目录的本地链接。改动 `client.js` 或重新同步 CSS 后，如果客户端 HMR 没有自动刷新，用 `plugin_manager` 对入口 `include:yomikata` 执行一次 `set_plugin(enabled: true)` 触发重组。

## 调整数据

词表都在 `skills/yomikata/yomikata_tokens/data.py`：`POS_MAP`、`ATTACH`、`CAUSAL_ENDINGS`、`FORM_BASE`、`FORM_DETAIL`、`CJK_EQUIVALENTS`、`SURFACE_READINGS`、`POS_OVERRIDES`、`NUMBER_DIGITS`、`NUMBER_UNITS`、`NATIVE_COUNTER_READINGS`、`COUNTER_SPECIAL`。规则逻辑在 `core.py`。
