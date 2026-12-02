---
layout: post
title: AI frameworks
date: 2026-12-01
reading_time: 20 min read
tags: [AI]
excerpt: 
---

目前主流的 AI 框架依照「底層訓練與推論」**以及**「上層 AI Agent 與應用編排」兩大技術層級，主要由各大科技巨頭與 AI 指標機構主導。

以下依照**大廠／大品牌**分類，整理目前業界最具代表性的 AI 框架：

---

### 1. Meta（深度學習與開源模型生態霸主）

* **PyTorch**：目前全球學術界與產業界最主流的深度學習框架，幾乎所有前沿大型模型（LLM、視覺與多模態模型）的首發訓練皆基於 PyTorch（現已捐贈給 Linux 基金會旗下的 PyTorch Foundation 託管，Meta 仍為核心主導者）。
* **Llama Stack**：Meta 針對生成式 AI 應用推出的標準化框架與 API 規範，整合模型推論（Inference）、RAG 檢索、工具呼叫與安全防護（Llama Guard）。

### 2. Google（大規模分散式訓練與跨語言 Agent 生態）

* **JAX**：Google 主力推動的高效能數值計算與機器學習框架，結合自動微分與 XLA 編譯器，極適合超大規模分散式訓練與 TPU 算力（如 Gemini 系列模型即大量採用 JAX 訓練）。
* **TensorFlow / Keras / LiteRT**：曾經的工業界標準，目前在既有企業生產環境與邊緣裝置推論（**LiteRT**，原 TensorFlow Lite）仍有深厚基礎；**Keras 3** 則轉型為可同時切換 PyTorch、JAX、TensorFlow 後端的高階 API。
* **Google ADK (Agent Development Kit)**：Google 推出的開源企業級 AI Agent 框架，支援 **Python 與 Java**，原生支援跨代理互通的 A2A（Agent-to-Agent）協議，且可部署於本地或任何容器環境（不綁定 GCP）。
* **Genkit**：面向全端與應用程式開發者的生成式 AI 框架，支援 TypeScript/JavaScript、Go 與 Python。

### 3. Microsoft（企業級整合與跨平台推論）

* **Microsoft Agent Framework (MAF)**：微軟將旗下的 **AutoGen**（多代理對話協作）與 **Semantic Kernel**（企業級 SDK）正式整併後推出的新一代統一 Agent 框架，支援 **Python 與 .NET (C#)**，深度整合 Azure 生態與 MCP、A2A 協議（原 AutoGen 已轉入維護模式）。
* **DeepSpeed**：針對超大規模模型訓練的記憶體最佳化（ZeRO 技術）與分散式運算框架，是訓練百億至千億參數模型的核心工具。
* **ONNX / ONNX Runtime**：微軟主導的開放模型格式與高效能跨平台推論引擎，讓不同框架訓練的模型能統一在雲端、Windows 或邊緣硬體上加速執行。

### 4. NVIDIA（GPU 硬體加速與企業級推論部署）

* **TensorRT / TensorRT-LLM**：針對 NVIDIA GPU 進行底層算子融合與量化最佳化的推論框架，在企業高併發、低延遲的 LLM 服務部署中具備極致效能。
* **NVIDIA NeMo**：端到端的生成式 AI 開發框架，涵蓋大規模資料清理（NeMo Curator）、模型訓練與微調、安全護欄（NeMo Guardrails）到企業部署。
* **NVIDIA Dynamo / Triton Inference Server**：用於資料中心等級的模型服務調度與分散式推論（Disaggregated Serving）架構。

### 5. Apple（端側算力與本機微調）

* **MLX**：Apple 專為 Apple Silicon（M 系列晶片統一記憶體架構）打造的陣列與機器學習框架，語法高度貼近 NumPy 與 PyTorch，是開發者在 Mac 本機端進行 LLM 微調與推論（如 `mlx-lm`）的首選。
* **Core ML**：將各類 AI 模型轉換並最佳化部署至 iOS、macOS 裝置端，直接調用 Apple 神經網路引擎（Neural Engine）的官方框架。

### 6. Amazon / AWS（雲端原生與模型驅動代理）

* **Strands Agents**：AWS 推出的開源、輕量化「模型驅動（Model-driven）」AI Agent SDK，強調減少繁瑣的硬編碼流程，並原生支援 MCP 協議與 AWS 雲端服務整合。
* **SageMaker SDK / Bedrock Agents**：AWS 針對大規模分散式訓練、微調與雲端託管代理工作流的核心開發工具（AWS 早期曾維護 Apache MXNet，現已全面擁抱 PyTorch 與 JAX 生態）。

### 7. OpenAI & Anthropic（前沿模型實驗室）

* **OpenAI Agents SDK**：OpenAI 官方推出的輕量級多 Agent 協作框架（由早期的 Swarm 演進而來），內建任務交接（Handoffs）、安全護欄（Guardrails）與追蹤除錯機制，且採模型無關（Provider-agnostic）設計。
* **Anthropic Claude Agent SDK & MCP**：Anthropic 針對自主編碼與複雜任務推出的 Agent 開發套件，並制定了 **MCP（Model Context Protocol）**，目前已成為各大廠 AI 框架連接外部工具與資料源的共同標準。

### 8. Hugging Face（開源模型生態中樞）

* **Transformers**：開源 AI 領域最核心的模型載入、微調與推論標準函式庫，幾乎所有開源權重模型都會第一時間支援 Transformers。
* **smolagents**：Hugging Face 推出的極簡程式碼導向（Code-centric）Agent 框架，讓模型直接生成精簡的 Python 程式碼來呼叫工具與完成複雜任務。

---

### 補充：非單一科技巨頭、但為業界事實標準的開源框架

除了上述科技大廠外，在實際系統架構中還有幾個不可或缺的開源標竿：

* **推論與部署引擎**：**vLLM**（源自 UC Berkeley，以 PagedAttention 技術成為開源 LLM 部署的標準配置）、**SGLang**（主打高吞吐量與複雜結構化推論加速）。
* **Agent 與 RAG 編排**：**LangChain / LangGraph**（目前企業生產環境採用率最高的狀態機與工作流編排框架）、**LlamaIndex**（專精於複雜文件解析與企業知識庫 RAG 管線）。

---

### 選型速查總結

| 應用場景 / 需求 | 首選大廠與主流框架 |
| --- | --- |
| **模型從頭訓練 / 深度研究** | **PyTorch** (Meta)、**JAX** (Google) |
| **開源模型微調與快速實驗** | **Transformers** (Hugging Face)、**NeMo** (NVIDIA) |
| **高併發 GPU 生產環境推論** | **TensorRT-LLM** (NVIDIA)、**vLLM**、**SGLang** |
| **Mac 本機端開發與微調** | **MLX** (Apple) |
| **企業級多 Agent 系統開發** | **Microsoft Agent Framework** (.NET/Python)、**Google ADK** (Java/Python)、**LangGraph**、**OpenAI Agents SDK** |
