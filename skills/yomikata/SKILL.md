---
name: yomikata
description: 把用户提供的日语单词、句子、段落或文章解析为带假名注音、逐词释义、翻译和语法说明的 Yomikata v1 JSON（yomikata 围栏），供 yomikata 插件渲染成可交互的精读卡片。
---

# Yomikata：日语文章精读

把用户提供的日语原文解析为一个 `yomikata` 围栏里的 JSON。机械部分（分词、注音、组词、词性）由脚本完成；你只负责语言理解部分（翻译、释义、语法说明、标题），并补脚本没能确定的地方。

把脚本当成黑盒：**只运行它，不要读取或搜索 `scripts/`、`yomikata_tokens/` 里的源码**，也不要写填充/校验脚本。直接读脚本生成的 JSON，按下面的规则填写语言字段，尽快输出最终结果。

## 第一步：环境检查（必须先做）

1. 运行 `python --version`；如果没有 `python` 命令，试 `py --version`。能看到版本号就继续。
   - 两步都提示找不到命令 → 环境里没有 Python。**直接回复用户**「当前环境未找到 Python，请先自行安装 Python 3.10 或更高版本，并确保 python 已加入 PATH」，然后停止。
2. 运行 `python -c "import importlib.util as u; print([m for m in ('sudachipy','sudachidict_core') if not u.find_spec(m)])"`，输出为空数组 `[]` 表示两项齐全；否则输出里列出的就是缺失的包。
   - 输出 `[]` → 进入第二步。
   - 有缺失 → 调用 `ask_user_question` 问：「检测到缺少 SudachiPy 依赖（列出缺的包），要我帮你安装吗？」给两个选项：`帮我安装 (Recommended)`、`我自己安装`。
     - 用户选「帮我安装」→ 运行 `python -m pip install "sudachipy==0.7.0" "sudachidict_core==20261015"`，成功后重新检查 import；失败把报错告诉用户。
     - 用户选「我自己安装」、跳过或自定义回答 → 不安装，请用户自行处理依赖。跳过不等于同意。
   - 在用户明确选择「帮我安装」之前，不要运行任何安装命令。

## 第二步：运行分词脚本

把用户给的日语原文**一字不改**写入一个临时文件（UTF-8，例如系统临时目录下的 `yomikata-input.txt`），然后运行：

```powershell
python <skill目录>/scripts/build_yomikata.py <临时输入文件> -o <临时输出文件> --stats
```

- 脚本基于 SudachiPy（`sudachidict_core`），输出 Yomikata v1 的 skeleton：`paragraphs` / `sentences` / `tokens`（含 `text`、`wordId`、`ruby`、可选 `inflection`）/ `words`（`id`、`lemma`、`reading`、`pos`、可选 `verbClass`）都已填好；`title`、`summary`、`translation`、`meaning` 为 `null`。
- 用文件读取工具读 `<临时输出文件>`。**不要加 `--check`**：`missing_ruby`、`unknown_word` 是留给模型处理的提示，不是脚本失败，也不需要为此查看源码。只有脚本本身无法运行（Python/依赖/文件错误）时才把错误告诉用户并停止。
- **原样保留**脚本生成的 `paragraphs`、`sentences`、`tokens`、`words` 的已有字段和取值：不要改 `text`、`ruby`、`wordId`、`id`、`lemma`、`reading`、`pos`、`verbClass`、`inflection`，不要重新分词、增删 token、重排或重分配 `wordId`。原文保真已由脚本保证。
- 你只需要在 skeleton 上填语言相关字段，以及补脚本未完成的部分（见下）。
- 临时文件放到 skill 目录之外（例如系统临时目录），不要写进 skill 目录或用户工作区；生成最终回复后，把你创建的输入文件、输出文件、填充/校验脚本等全部临时文件删除，保持 skill 目录干净。

## 第三步：填写语言字段

只输出一个围栏，围栏内是**紧凑合法的 JSON（一行）**，不要缩进美化，围栏外不要有任何解释或其他代码块。若输入中确实没有日语文本，只用一句话请用户提供原文，不输出 JSON。

```text
```yomikata
{...紧凑JSON...}
```
```

### 填写内容

1. `title`：简短日语标题（原文有标题就原样用，没有就拟一个）。`summary`：一两句 `translationLanguage` 概述（短文可省略）。`level`：`N5`/`N4`/`N3`/`N2`/`N1`，不确定就省略。
2. 每句 `sentences[].translation`：自然流畅的译文。可加句级 `meaning`（可选，补充句意）。短文不必逐句硬译，但每句 `translation` 必须填（不能留 `null`）。
3. 每句 `sentences[].grammar`（可选，0–3 条）：只写真正影响理解、不重复的句式。`pattern` 用日语（如 `〜てから`），`explanation` 用 `translationLanguage` 简明说明。普通基础语法不必硬凑。
4. 每个词条 `words[].meaning`：当前语境下最贴切的简短释义，不能留 `null`。
5. `words[].notes`（可选）：只在必须时写，例如脚本的读音/原形受限于词典无法判断，需说明正确读法或标准写法；或原文有简体字、错字时说明。没有必要的字段一律不写。
6. `translationLanguage` 默认 `zh-CN`；用户指定其他目标语言时改为对应 BCP 47 标签，译文/释义/说明随之换语言；`title`、`text`、`lemma`、`pattern` 保持日语。
7. 尽量精简：短文的 `summary`、`grammar` 能省则省，减少输出长度。

### 脚本无法完成、需要你补的情况

- 脚本输出中 `stats.missing_ruby` 计数大于 0：说明有含汉字的 token 没有 `ruby`。按上下文给这些 token 补 `ruby` 数组（按汉字块对齐、`ruby[].text` 拼接等于 `text`、含汉字的块写平假名 `reading`、送假名省略 `reading`），不要改 `text`。
- 原文有错字（如 `见付けった`）时脚本可能拆分出的 token 不理想，但不要改 `tokens`/`wordId`；在对应 `words` 条目的 `notes` 里说明即可。
- 脚本 `stats.unknown_word` 大于 0：有词读音缺口，在对应词条的 `notes` 说明或在合理处补 `reading`/`ruby`。
- 以上两种计数直接按规则处理，不需要读取 `core.py`/`data.py` 确认实现。

## 收尾

输出最终围栏之前（或工具调用结束、正式回复之前），删除本次创建的所有临时文件（输入文本、脚本输出、填充脚本等），并确认 skill 目录下没有留下 `.tmp`、临时 JSON 等文件。
