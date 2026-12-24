---
layout: post
title: Distributed Llama 分散式 AI 推論叢集安裝與操作手冊
date: 2026-12-21
reading_time: 30 min read
tags: [AI]
excerpt: 
---

**適用環境：Ubuntu Server 24.04 LTS、浩鑫 SH87、6 台 CPU 主機**

- 專案名稱：[Distributed Llama](https://github.com/b4rtaz/distributed-llama)
- 專案作者：[Bart Tadych（b4rtaz）](https://github.com/b4rtaz/)
- 開發語言：C++
- 軟體授權：MIT License
- 運算方式：Distributed Tensor Parallelism（分散式張量平行運算）
- 實驗模型：Meta Llama 3.2 3B、Llama 3.1 8B、Llama 3.3 70B
- 文件日期：2026 年 12 月 21 日

---

# 一、硬體環境與可行性評估

## 1.1 主機硬體規格

依照現有的設備，整體硬體資源如下。

| 硬體項目 | 單台規格 | 六台合計 |
|---|---|---|
| 主機 | Shuttle SH87 | 6 台 |
| CPU | Intel Core i5-4440 | 6 顆 |
| CPU 架構 | Haswell | Haswell |
| CPU 核心 | 4 Cores | 24 Cores |
| CPU 執行緒 | 4 Threads | 24 Threads |
| CPU 時脈 | 3.1～3.3 GHz | — |
| 記憶體 | 32 GB DDR3 | 192 GB |
| 儲存空間 | 512 GB | 3,072 GB |
| 獨立顯示卡 | 無 | 無 |
| 網路介面 | 2 × Ethernet | 12 個 |
| 作業系統 | Ubuntu 24.04 LTS | 6 套 |
| AVX2 | 支援 | 全部支援 |

Intel i5-4440 支援 AVX2 指令集，符合 Distributed Llama 的 x86-64 CPU 最佳化需求，因此這批設備可以進行純 CPU 分散式 LLM 推論實驗。[Intel](https://www.intel.com/content/www/us/en/products/sku/75038/intel-core-i54440-processor-6m-cache-up-to-3-30-ghz/specifications.html?utm_source=chatgpt.com)

本次不需要安裝 CUDA、NVIDIA Driver、PyTorch 或 GPU 相關套件。

## 1.2 Distributed Llama 的重要限制

**目前官方版本無法直接使用六台主機共同執行同一個模型。**

Distributed Llama 採用 Tensor Parallelism，官方列出的限制包括：

- 節點總數必須為 2 的次方。
- Root 本身也會參與模型運算。
- 最大節點數受模型 KV Heads 數量限制。
- Q40 量化模型需搭配 Q80 同步緩衝區。[GitHub](https://github.com/b4rtaz/distributed-llama?utm_source=chatgpt.com)

| 主機數量 | Root | Worker | 是否支援 |
|---:|---:|---:|---|
| 1 | 1 | 0 | 支援 |
| 2 | 1 | 1 | 支援 |
| 3 | 1 | 2 | 不支援 |
| 4 | 1 | 3 | 支援 |
| 5 | 1 | 4 | 不支援 |
| 6 | 1 | 5 | 不支援 |
| 8 | 1 | 7 | 支援，須符合模型限制 |

因此，六台主機採用 **4＋2 雙叢集架構**。

## 1.3 建議運算資源配置

| 項目 | Cluster A 主叢集 | Cluster B 測試叢集 |
|---|---|---|
| 主機數量 | 4 台 | 2 台 |
| CPU 核心 | 16 Cores | 8 Cores |
| 記憶體 | 128 GB | 64 GB |
| 儲存容量 | 2,048 GB | 1,024 GB |
| Root | 1 台 | 1 台 |
| Worker | 3 台 | 1 台 |
| 主要模型 | Llama 3.3 70B | Llama 3.1 8B |
| 實驗用途 | 大模型分散式推論 | 小模型推論及效能比較 |

兩組可同時運作，分別提供獨立的 AI API 服務。

日後若再取得兩台相同規格的主機，即可進行八台主機、32 核心、256 GB RAM 的單一分散式推論實驗。

---

# 二、實驗模型選擇

考量模型使用政策，本次全部採用 Meta Llama 系列。

Distributed Llama 已提供預先轉換完成的模型，可以透過官方 Python 程式直接下載。

| 模型 | 量化格式 | 官方標示容量 | 建議實驗節點 | 用途 |
|---|---|---:|---|---|
| Llama 3.2 1B Instruct | Q40 | 1.7 GB | 1、2 | 基礎測試 |
| Llama 3.2 3B Instruct | Q40 | 3.4 GB | 1、2、4 | 環境驗證 |
| Llama 3.1 8B Instruct | Q40 | 6.32 GB | 1、2、4 | 效能比較 |
| Llama 3.3 70B Instruct | Q40 | 約 40 GB | 2、4 | 大模型分散式實驗 |
| Llama 3.1 405B Instruct | Q40 | 238 GB | 不建議 | 現有設備容量不足 |

以上模型容量及下載方式依據官方專案說明。[GitHub](https://github.com/b4rtaz/distributed-llama?utm_source=chatgpt.com)

其中 Llama 3.3 70B 的 Hugging Face 實際檔案總量約為 43.3 GB，模型作者估計需要約 42 GB RAM，實際運作還要考量 KV Cache、作業系統與其他額外記憶體。[huggingface.co](https://huggingface.co/b4rtaz/Llama-3_3-70B-Q40-Instruct-Distributed-Llama/tree/main?utm_source=chatgpt.com)

### 建議安裝及測試順序

1. Llama 3.2 3B 單機測試。
2. Llama 3.2 3B 雙機測試。
3. Llama 3.2 3B 四機測試。
4. Llama 3.1 8B 雙機及四機測試。
5. Llama 3.3 70B 四機測試。
6. 同時啟動兩組 AI API 服務。

---

# 三、網路架構規劃

SH87 有雙網卡，建議將管理網路與 AI 運算網路分開。

## 3.1 雙網卡用途

| 項目 | LAN 1 管理網路 | LAN 2 AI 運算網路 |
|---|---|---|
| 用途 | SSH、Internet、套件更新、模型下載 | 模型權重傳輸、節點同步 |
| IP 配置 | DHCP 或既有固定 IP | 固定 IP |
| 網段 | 依照公司現有網段 | 10.87.0.0/24 |
| Gateway | 有 | 不設定 |
| DNS | 有 | 不設定 |
| 交換器 | 既有網路交換器 | 獨立 Gigabit Switch |
| MTU | 1500 | 初期維持 1500 |

以下假設兩張網卡均可協商至 Gigabit Ethernet，實際速度仍須透過 `ethtool` 確認。

## 3.2 網路拓樸

```mermaid
flowchart TB
    Internet["Internet"]
    MG["管理網路交換器"]
    SW["AI 專用 Gigabit Switch<br/>10.87.0.0/24"]

    Internet --> MG

    subgraph A["Cluster A　128 GB RAM"]
        A1["SH87-01\nRoot A"]
        A2["SH87-02\nWorker A1"]
        A3["SH87-03\nWorker A2"]
        A4["SH87-04\nWorker A3"]
    end

    subgraph B["Cluster B　64 GB RAM"]
        B1["SH87-05\nRoot B"]
        B2["SH87-06\nWorker B1"]
    end

    MG -. LAN 1 .-> A1
    MG -.-> A2
    MG -.-> A3
    MG -.-> A4
    MG -. LAN 1 .-> B1
    MG -.-> B2

    A1 --- SW
    A2 --- SW
    A3 --- SW
    A4 --- SW
    B1 --- SW
    B2 --- SW
```

## 3.3 IP Address 規劃

以下為建議配置，管理網路 IP 請依照現有的網段修改。

| 主機名稱 | LAN 1 管理 IP（範例） | LAN 2 運算 IP | 角色 |
|---|---|---|---|
| SH87-01 | 192.168.1.101 | 10.87.0.11 | Root A |
| SH87-02 | 192.168.1.102 | 10.87.0.12 | Worker A1 |
| SH87-03 | 192.168.1.103 | 10.87.0.13 | Worker A2 |
| SH87-04 | 192.168.1.104 | 10.87.0.14 | Worker A3 |
| SH87-05 | 192.168.1.105 | 10.87.0.15 | Root B |
| SH87-06 | 192.168.1.106 | 10.87.0.16 | Worker B1 |

請先確認 `10.87.0.0/24` 沒有與公司內網、VPN 或 Docker 網段重疊。

## 3.4 網路設備需求

- 1 台 8 Port Gigabit Ethernet Switch，供 AI 運算網路使用。
- 6 條 Cat5e 或 Cat6 網路線，供 AI 運算網路使用。
- 6 條管理網路線。
- 既有管理網路交換器。

第一階段先使用獨立的 Gigabit Switch，不需要設定 LACP、Bonding 或 Jumbo Frame，後續再逐項實驗網路最佳化。

---

# 四、Ubuntu 24.04 基礎環境安裝

**執行對象：全部六台主機。**

建議使用 Ubuntu Server 24.04 LTS AMD64 版本，減少圖形桌面占用的記憶體。

官方下載位置：

[Ubuntu Server 24.04 LTS](https://releases.ubuntu.com/24.04/)

安裝時建議勾選 OpenSSH Server，並使用具備 sudo 權限的一般帳號。

## 4.1 更新作業系統

```bash
sudo apt update
sudo apt upgrade -y
```

若更新包含核心套件，建議重新開機。

```bash
sudo reboot
```

## 4.2 安裝必要套件

```bash
sudo apt install -y \
    build-essential \
    git \
    cmake \
    python3 \
    python3-venv \
    openssh-server \
    curl \
    wget \
    ca-certificates \
    htop \
    btop \
    tmux \
    iperf3 \
    ethtool \
    iputils-ping \
    net-tools \
    jq \
    lm-sensors \
    sysstat \
    ufw
```

若安裝 `iperf3` 時詢問是否設定為常駐服務，初期可以選擇 No。

主要套件用途如下。

| 套件 | 用途 |
|---|---|
| build-essential | 編譯 C++ 程式 |
| git | 下載 Distributed Llama |
| python3 | 執行模型下載程式 |
| openssh-server | 遠端管理主機 |
| htop、btop | 監控 CPU 及 RAM |
| tmux | 保持背景工作階段 |
| iperf3 | 測試節點間網路效能 |
| ethtool | 確認網卡連線速度 |
| jq | 解析 API 回傳資料 |
| lm-sensors | 監控 CPU 溫度 |
| sysstat | 系統效能監控 |

## 4.3 確認 CPU 規格

```bash
lscpu
```

預期可以看到以下資訊。

```text
Architecture:          x86_64
CPU(s):                4
Thread(s) per core:    1
Core(s) per socket:    4
Model name:            Intel(R) Core(TM) i5-4440 CPU @ 3.10GHz
```

確認 AVX2 指令集。

```bash
grep -m1 -ow avx2 /proc/cpuinfo
```

正常應回傳：

```text
avx2
```

也可以一次檢查相關 CPU 指令集。

```bash
grep -m1 '^flags' /proc/cpuinfo |
tr ' ' '\n' |
grep -E '^(avx|avx2|fma|f16c)$'
```

## 4.4 確認記憶體及硬碟

```bash
free -h
```

```bash
lsblk
```

```bash
df -h
```

建議每台確認可辨識約 31 GiB 左右的記憶體，Root 主機至少保留 100 GB 可用磁碟空間，以便下載模型、保留不同版本及進行實驗。

## 4.5 設定主機名稱

以第一台為例。

```bash
sudo hostnamectl set-hostname sh87-01
```

其他五台依序修改為：

```text
sh87-02
sh87-03
sh87-04
sh87-05
sh87-06
```

同步確認 `/etc/hosts` 中原本的 `127.0.1.1` 主機名稱對應。

```bash
sudo nano /etc/hosts
```

第一台例如：

```text
127.0.0.1 localhost
127.0.1.1 sh87-01
```

保留原有其他必要設定。

---

# 五、設定雙網卡及固定 IP

**執行對象：全部六台主機。**

## 5.1 確認網卡名稱

```bash
ip -br address
```

假設結果如下。

```text
lo        UNKNOWN    127.0.0.1/8
enp2s0    UP         192.168.1.101/24
enp3s0    UP
```

本手冊後續假設：

| 網卡 | 用途 |
|---|---|
| enp2s0 | 管理網路 |
| enp3s0 | AI 運算網路 |

實際網卡名稱可能為 `eno1`、`enp1s0` 或其他名稱，請以主機實際結果為準。

確認目前的預設路由。

```bash
ip route
```

例如：

```text
default via 192.168.1.1 dev enp2s0
```

代表 `enp2s0` 為管理網卡。

## 5.2 確認網卡連線速度

```bash
sudo ethtool enp2s0
```

```bash
sudo ethtool enp3s0
```

主要確認以下欄位。

```text
Speed: 1000Mb/s
Duplex: Full
Link detected: yes
```

如果只顯示 `100Mb/s`，建議優先檢查網路線、交換器及網卡連線狀態。

## 5.3 備份 Netplan 設定

```bash
sudo cp -a /etc/netplan \
    "/root/netplan-backup-$(date +%Y%m%d-%H%M%S)"
```

查看目前的網路設定。

```bash
sudo netplan get
```

```bash
ls -l /etc/netplan/
```

Ubuntu Server 24.04 可透過 Netplan 管理固定 IP。以下設定以 Ubuntu Server 預設的 systemd-networkd 環境為例。[ubuntu.com](https://ubuntu.com/server/docs/explanation/networking/configuring-networks/?utm_source=chatgpt.com)

## 5.4 建立 AI 專用網卡設定

以下以 SH87-01 為例。

```bash
sudo nano /etc/netplan/90-dllama.yaml
```

輸入以下內容。

```yaml
network:
  version: 2
  ethernets:
    enp3s0:
      dhcp4: false
      dhcp6: false
      accept-ra: false
      link-local: []
      optional: true
      addresses:
        - 10.87.0.11/24
      mtu: 1500
```

其他主機只需要修改 IP。

| 主機 | addresses |
|---|---|
| SH87-01 | 10.87.0.11/24 |
| SH87-02 | 10.87.0.12/24 |
| SH87-03 | 10.87.0.13/24 |
| SH87-04 | 10.87.0.14/24 |
| SH87-05 | 10.87.0.15/24 |
| SH87-06 | 10.87.0.16/24 |

這張網卡不設定 Gateway 及 DNS。

如果原本其他 YAML 已經設定同一張網卡，請先整合該網卡的設定，避免重複配置 IP。

## 5.5 套用設定

```bash
sudo chmod 600 /etc/netplan/90-dllama.yaml
```

```bash
sudo netplan generate
```

確認沒有錯誤後執行：

```bash
sudo netplan try --timeout 120
```

確認管理網路及 SSH 仍然正常，再按 Enter 接受設定。`netplan try` 提供逾時還原機制，遠端操作時仍建議保留本機主控台，以便處理還原失敗的情況。[Netplan documentation](https://netplan.readthedocs.io/en/stable/netplan-try/?utm_source=chatgpt.com)

確認設定結果。

```bash
ip -br address
ip route
```

SH87-01 預期會出現：

```text
default via 192.168.1.1 dev enp2s0
10.87.0.0/24 dev enp3s0 proto kernel scope link src 10.87.0.11
```

---

# 六、設定主機名稱解析及網路測試

## 6.1 設定運算網路主機名稱

全部六台主機修改：

```bash
sudo nano /etc/hosts
```

在檔案下方加入：

```text
10.87.0.11    sh87-01-ai
10.87.0.12    sh87-02-ai
10.87.0.13    sh87-03-ai
10.87.0.14    sh87-04-ai
10.87.0.15    sh87-05-ai
10.87.0.16    sh87-06-ai
```

## 6.2 測試所有節點

在 SH87-01 執行：

```bash
for i in 12 13 14 15 16
do
    ping -c 3 10.87.0.$i
done
```

在其他主機上，也要確認同組節點間可以互相連線。

確認實際資料傳輸經過第二張網卡。

```bash
ip route get 10.87.0.12
```

SH87-01 預期結果：

```text
10.87.0.12 dev enp3s0 src 10.87.0.11
```

## 6.3 測試網路頻寬

在 SH87-02 執行：

```bash
iperf3 -s -1 -B 10.87.0.12
```

在 SH87-01 執行：

```bash
iperf3 -c 10.87.0.12 \
    -B 10.87.0.11 \
    -P 4 \
    -t 10
```

在網路環境正常的 Gigabit Ethernet 下，可將以下數值作為初步驗收目標。

| 項目 | 建議目標 |
|---|---|
| 網卡連線速度 | 1000 Mbps |
| TCP 實際吞吐量 | 900 Mbps 以上 |
| 區域網路 Ping | 1 ms 以下 |
| Packet Loss | 0% |
| Duplex | Full |

如果防火牆已啟用，需在測試期間允許指定來源連入 TCP 5201，測試結束後移除該規則。

**Distributed Llama 的運算效能會受到網路頻寬及延遲影響，這一步建議六台都完成。**

## 6.4 設定防火牆

先確認目前狀態。

```bash
sudo ufw status verbose
```

如果 UFW 已啟用且預設拒絕外部連入，可依下列方式允許同組節點互相通訊。

在 SH87-02、03、04 執行：

```bash
for i in 11 12 13 14
do
    sudo ufw allow in on enp3s0 \
        proto tcp \
        from 10.87.0.$i \
        to any port 9999
done
```

在 SH87-06 執行：

```bash
sudo ufw allow in on enp3s0 \
    proto tcp \
    from 10.87.0.15 \
    to any port 9999
```

Distributed Llama 的 Worker 之間也可能建立連線，因此 Cluster A 需考量 Worker 彼此之間的通訊。[DeepWiki](https://deepwiki.com/b4rtaz/distributed-llama/2.3-network-communication?utm_source=chatgpt.com)

如果 UFW 目前尚未啟用，請先確認管理網路的 SSH 規則及公司資安設定，再決定是否啟用。

---

# 七、安裝 Distributed Llama

**執行對象：全部六台主機。**

## 7.1 下載原始碼

```bash
cd ~
```

```bash
git clone https://github.com/b4rtaz/distributed-llama.git
```

```bash
cd ~/distributed-llama
```

確認版本。

```bash
git log -1
```

```bash
git rev-parse HEAD
```

請記錄第一台主機的 Git Commit ID，並確認其他五台完全相同，以避免不同版本之間的通訊相容性問題。

## 7.2 編譯 Distributed Llama

```bash
cd ~/distributed-llama
```

```bash
make -j4 dllama
```

```bash
make -j4 dllama-api
```

其中 `-j4` 代表使用四個平行編譯工作，對應 i5-4440 的四個 CPU 核心。

目前官方 Makefile 預設會使用 `-march=native`、`-mtune=native` 及 `-O3` 等編譯最佳化參數，因此建議在每台 SH87 上分別編譯。[GitHub](https://github.com/b4rtaz/distributed-llama/blob/main/Makefile?utm_source=chatgpt.com)

## 7.3 確認編譯結果

```bash
ls -lh dllama dllama-api
```

應該會看到兩個執行檔。

| 執行檔 | 功能 |
|---|---|
| dllama | 執行模型推論、聊天及 Worker |
| dllama-api | 提供 HTTP API 服務 |

執行以下指令查看程式使用說明。

```bash
./dllama
```

主要操作模式如下。

| 指令 | 功能 |
|---|---|
| `./dllama inference` | 模型推論及效能測試 |
| `./dllama chat` | 互動式聊天 |
| `./dllama worker` | 啟動運算節點 |
| `./dllama-api` | 啟動 API Server |

以上為官方 Linux 安裝與操作方式。[GitHub](https://github.com/b4rtaz/distributed-llama/blob/main/docs/HOW_TO_RUN_LINUX_MACOS_WIN.md?utm_source=chatgpt.com)

---

# 八、下載 AI 模型

**執行對象：SH87-01、SH87-05 兩台 Root 主機。**

Distributed Llama 的架構由 Root 負責載入模型，再將模型權重分配給各 Worker。

因此 Worker 不需要下載模型，也不需要另外架設 NFS。

## 8.1 查看支援模型

```bash
cd ~/distributed-llama
```

```bash
python3 launch.py
```

## 8.2 下載 Llama 3.2 3B

在 SH87-01 及 SH87-05 執行：

```bash
cd ~/distributed-llama

python3 launch.py llama3_2_3b_instruct_q40 \
    -skip-run \
    -skip-script
```

上述兩個選項可以讓程式只下載模型，不立即啟動推論或額外產生執行腳本。[GitHub](https://github.com/b4rtaz/distributed-llama/blob/main/launch.py?utm_source=chatgpt.com)

下載完成後查看檔案。

```bash
ls -lh models/llama3_2_3b_instruct_q40/
```

應該會出現：

```text
dllama_model_llama3_2_3b_instruct_q40.m
dllama_tokenizer_llama3_2_3b_instruct_q40.t
```

## 8.3 下載 Llama 3.1 8B

在 SH87-01 及 SH87-05 執行：

```bash
cd ~/distributed-llama

python3 launch.py llama3_1_8b_instruct_q40 \
    -skip-run \
    -skip-script
```

## 8.4 下載 Llama 3.3 70B

只需要在 SH87-01 執行。

```bash
cd ~/distributed-llama

python3 launch.py llama3_3_70b_instruct_q40 \
    -skip-run \
    -skip-script
```

由於模型較大，建議透過 tmux 進行下載。

```bash
tmux new -s download70b
```

進入 tmux 後執行上述下載指令。

按下 `Ctrl+B`，再按 `D`，即可離開工作階段，讓下載繼續執行。

重新進入：

```bash
tmux attach -t download70b
```

## 8.5 確認模型大小

```bash
cd ~/distributed-llama

du -sh models/*
```

Llama 3.3 70B 的模型由 11 個分片組成，官方 `launch.py` 會依序下載並合併。依照目前公布的分片大小，合併後的模型應為 43,302,682,784 Bytes。[huggingface.co](https://huggingface.co/b4rtaz/Llama-3_3-70B-Q40-Instruct-Distributed-Llama/raw/main/dllama_model_llama-3.3-70b_q40aa?utm_source=chatgpt.com)

可以使用以下指令確認。

```bash
cd ~/distributed-llama

M=llama3_3_70b_instruct_q40

stat -c '%s %n' \
    "models/$M/dllama_model_${M}.m" \
    "models/$M/dllama_tokenizer_${M}.t"
```

| 檔案 | 預期大小（Bytes） |
|---|---:|
| Llama 3.2 3B Model | 3,383,783,584 |
| Llama 3.3 70B Model | 43,302,682,784 |
| Llama 3.2 3B Tokenizer | 1,865,310 |
| Llama 3.3 70B Tokenizer | 1,865,310 |

如需進一步確認下載完整性，可使用文末附錄的 SHA-256 校驗程式。

---

# 九、單機推論測試

**執行對象：SH87-01。**

先確認單一主機可以正常執行模型。

## 9.1 Llama 3.2 3B 單機測試

```bash
cd ~/distributed-llama

M=llama3_2_3b_instruct_q40

./dllama inference \
    --model "models/$M/dllama_model_${M}.m" \
    --tokenizer "models/$M/dllama_tokenizer_${M}.t" \
    --buffer-float-type q80 \
    --nthreads 4 \
    --max-seq-len 2048 \
    --prompt "Explain what PostgreSQL is." \
    --steps 128
```

## 9.2 各參數說明

| 參數 | 設定值 | 說明 |
|---|---|---|
| `--model` | `.m` | 模型權重 |
| `--tokenizer` | `.t` | Tokenizer 檔案 |
| `--buffer-float-type` | q80 | 節點同步資料精度 |
| `--nthreads` | 4 | CPU 運算執行緒 |
| `--max-seq-len` | 2048 | 最大序列長度 |
| `--prompt` | 文字 | 輸入問題 |
| `--steps` | 128 | 推論產生 Token 的步數設定 |
| `--workers` | IP:Port | 指定遠端運算節點 |

初期建議 `--nthreads` 設定為 4，`--max-seq-len` 設定為 2048。

後續再觀察記憶體使用量，逐步提高至 4096 或更高。

## 9.3 單機互動式聊天

```bash
cd ~/distributed-llama

M=llama3_2_3b_instruct_q40

./dllama chat \
    --model "models/$M/dllama_model_${M}.m" \
    --tokenizer "models/$M/dllama_tokenizer_${M}.t" \
    --buffer-float-type q80 \
    --nthreads 4 \
    --max-seq-len 2048
```

可輸入測試問題：

```text
What is a distributed database?
```

```text
請使用繁體中文說明 PostgreSQL 的 MVCC 運作原理。
```

若能正常產生回應，即完成單機環境驗證。

---

# 十、建立雙機分散式推論環境

本階段先使用 SH87-01 與 SH87-02。

| 主機 | IP | 角色 |
|---|---|---|
| SH87-01 | 10.87.0.11 | Root |
| SH87-02 | 10.87.0.12 | Worker |

## 10.1 啟動 Worker

在 SH87-02 執行：

```bash
cd ~/distributed-llama

./dllama worker \
    --host 10.87.0.12 \
    --port 9999 \
    --nthreads 4
```

正常情況下會進入等待 Root 連線的狀態。

在另一個終端機確認：

```bash
ss -lntp | grep 9999
```

預期可以看到 `10.87.0.12:9999` 正在監聽。

## 10.2 啟動 Root 推論

在 SH87-01 執行：

```bash
cd ~/distributed-llama

M=llama3_2_3b_instruct_q40

./dllama inference \
    --model "models/$M/dllama_model_${M}.m" \
    --tokenizer "models/$M/dllama_tokenizer_${M}.t" \
    --buffer-float-type q80 \
    --nthreads 4 \
    --max-seq-len 2048 \
    --prompt "Explain what PostgreSQL is." \
    --steps 128 \
    --workers 10.87.0.12:9999
```

此時系統將使用：

- 2 台主機。
- 8 顆 CPU 核心。
- 64 GB 實體記憶體總容量。

Root 將負責讀取模型、分配權重及協調推論。

## 10.3 確認 Worker 是否參與運算

在 SH87-02 另一個終端機執行：

```bash
htop
```

或：

```bash
btop
```

觀察 CPU 使用率、記憶體使用量及網路流量。

Root 結束推論後，請確認 Worker 是否仍處於監聽狀態。如果已結束，下一次推論前重新啟動 Worker。

---

# 十一、建立四機分散式推論環境

**本階段為主要實驗環境。**

## 11.1 啟動三台 Worker

### SH87-02

```bash
cd ~/distributed-llama

./dllama worker \
    --host 10.87.0.12 \
    --port 9999 \
    --nthreads 4
```

### SH87-03

```bash
cd ~/distributed-llama

./dllama worker \
    --host 10.87.0.13 \
    --port 9999 \
    --nthreads 4
```

### SH87-04

```bash
cd ~/distributed-llama

./dllama worker \
    --host 10.87.0.14 \
    --port 9999 \
    --nthreads 4
```

## 11.2 執行 Llama 3.2 3B 四機推論

在 SH87-01 執行：

```bash
cd ~/distributed-llama

M=llama3_2_3b_instruct_q40

./dllama inference \
    --model "models/$M/dllama_model_${M}.m" \
    --tokenizer "models/$M/dllama_tokenizer_${M}.t" \
    --buffer-float-type q80 \
    --nthreads 4 \
    --max-seq-len 2048 \
    --prompt "Explain what PostgreSQL is." \
    --steps 128 \
    --workers \
        10.87.0.12:9999 \
        10.87.0.13:9999 \
        10.87.0.14:9999
```

## 11.3 執行 Llama 3.1 8B 四機推論

確認三台 Worker 已經重新進入等待狀態。

在 SH87-01 執行：

```bash
cd ~/distributed-llama

M=llama3_1_8b_instruct_q40

./dllama inference \
    --model "models/$M/dllama_model_${M}.m" \
    --tokenizer "models/$M/dllama_tokenizer_${M}.t" \
    --buffer-float-type q80 \
    --nthreads 4 \
    --max-seq-len 2048 \
    --prompt "Explain what PostgreSQL is." \
    --steps 128 \
    --workers \
        10.87.0.12:9999 \
        10.87.0.13:9999 \
        10.87.0.14:9999
```

---

# 十二、執行 Llama 3.3 70B 大模型

這批設備最值得進行的實驗：單台 SH87 只有 32 GB RAM，透過分散式運算，可以驗證能否執行超過單一節點記憶體容量的大型語言模型。

## 12.1 預估資源分配

| 項目 | 數值 |
|---|---:|
| 模型 | Llama 3.3 70B Instruct |
| 量化格式 | Q40 |
| 模型檔案 | 約 43.3 GB |
| 主機數量 | 4 |
| CPU 核心 | 16 |
| 實體記憶體總容量 | 128 GB |
| 平均每台模型權重粗估 | 約 10.8 GB |
| 初始 Context Length | 1024 |
| 每台執行緒 | 4 |

實際記憶體分配不會完全平均，Root 通常需要更多記憶體，還須加上 KV Cache 及運算緩衝區。

## 12.2 啟動 Worker

在 SH87-02、03、04 分別啟動第十一章的 Worker 指令。

## 12.3 啟動 70B 推論

在 SH87-01 執行：

```bash
cd ~/distributed-llama

M=llama3_3_70b_instruct_q40

./dllama inference \
    --model "models/$M/dllama_model_${M}.m" \
    --tokenizer "models/$M/dllama_tokenizer_${M}.t" \
    --buffer-float-type q80 \
    --nthreads 4 \
    --max-seq-len 1024 \
    --prompt "Hello, introduce yourself." \
    --steps 32 \
    --workers \
        10.87.0.12:9999 \
        10.87.0.13:9999 \
        10.87.0.14:9999
```

第一次建議只產生 32 個 Token，確認模型可以完成載入及推論。

成功後逐步調整：

| 測試階段 | max-seq-len | steps |
|---|---:|---:|
| 第一次 | 1024 | 32 |
| 第二次 | 2048 | 128 |
| 第三次 | 4096 | 256 |
| 第四次 | 8192 | 512 |

每次提高參數前先確認記憶體、Swap、CPU 溫度及推論穩定性。

## 12.4 啟動 70B 聊天模式

```bash
cd ~/distributed-llama

M=llama3_3_70b_instruct_q40

./dllama chat \
    --model "models/$M/dllama_model_${M}.m" \
    --tokenizer "models/$M/dllama_tokenizer_${M}.t" \
    --buffer-float-type q80 \
    --nthreads 4 \
    --max-seq-len 2048 \
    --workers \
        10.87.0.12:9999 \
        10.87.0.13:9999 \
        10.87.0.14:9999
```

由於 CPU 為 2013 年的 Haswell 架構，加上 Gigabit Ethernet 的同步成本，70B 模型可能需要較長的載入及回應時間。

目前沒有這組 SH87 硬體的實測資料，因此不預先假設它能達到多少 Tokens/s。

---

# 十三、建立第二組雙機叢集

SH87-05 與 SH87-06 可以獨立運作。

## 13.1 SH87-06 啟動 Worker

```bash
cd ~/distributed-llama

./dllama worker \
    --host 10.87.0.16 \
    --port 9999 \
    --nthreads 4
```

## 13.2 SH87-05 啟動 Llama 3.1 8B

```bash
cd ~/distributed-llama

M=llama3_1_8b_instruct_q40

./dllama chat \
    --model "models/$M/dllama_model_${M}.m" \
    --tokenizer "models/$M/dllama_tokenizer_${M}.t" \
    --buffer-float-type q80 \
    --nthreads 4 \
    --max-seq-len 2048 \
    --workers 10.87.0.16:9999
```

此時六台主機都可以參與 AI 運算。

| 叢集 | 模型 | 主機數 | RAM |
|---|---|---:|---:|
| Cluster A | Llama 3.3 70B | 4 | 128 GB |
| Cluster B | Llama 3.1 8B | 2 | 64 GB |
| 合計 | 兩個獨立模型服務 | 6 | 192 GB |

---

# 十四、建立 AI REST API 服務

Distributed Llama 提供 `dllama-api`，可以讓 Python、網頁程式或其他應用系統透過 HTTP 呼叫模型，支援 Chat Completions 類型的介面。[GitHub](https://github.com/b4rtaz/distributed-llama/blob/main/docs/HOW_TO_RUN_LINUX_MACOS_WIN.md?utm_source=chatgpt.com)

啟動 API 前，請先結束原本的 `inference` 或 `chat` 程序，並確認 Worker 已準備就緒。

## 14.1 Cluster A 啟動 70B API

在 SH87-01 執行：

```bash
cd ~/distributed-llama

M=llama3_3_70b_instruct_q40

./dllama-api \
    --host 127.0.0.1 \
    --port 8080 \
    --model "models/$M/dllama_model_${M}.m" \
    --tokenizer "models/$M/dllama_tokenizer_${M}.t" \
    --buffer-float-type q80 \
    --nthreads 4 \
    --max-seq-len 2048 \
    --workers \
        10.87.0.12:9999 \
        10.87.0.13:9999 \
        10.87.0.14:9999
```

## 14.2 Cluster B 啟動 8B API

在 SH87-05 執行：

```bash
cd ~/distributed-llama

M=llama3_1_8b_instruct_q40

./dllama-api \
    --host 127.0.0.1 \
    --port 8080 \
    --model "models/$M/dllama_model_${M}.m" \
    --tokenizer "models/$M/dllama_tokenizer_${M}.t" \
    --buffer-float-type q80 \
    --nthreads 4 \
    --max-seq-len 2048 \
    --workers 10.87.0.16:9999
```

## 14.3 測試 API

在各自的 Root 主機另外開啟一個終端機。

```bash
curl -fsS http://127.0.0.1:8080/v1/models | jq
```

測試聊天：

```bash
curl -fsS http://127.0.0.1:8080/v1/chat/completions \
    -H "Content-Type: application/json" \
    -d '{
        "model": "llama",
        "messages": [
            {
                "role": "user",
                "content": "請使用繁體中文介紹分散式資料庫。"
            }
        ],
        "temperature": 0.7,
        "max_tokens": 128,
        "stream": false
    }' | jq
```

若使用的版本要求指定模型名稱，請將 `model` 改為 `/v1/models` 實際回傳的模型 ID。

## 14.4 從其他電腦呼叫 API

初期建議透過 SSH Tunnel 存取，避免直接將模型服務暴露於公司網路。

在 Windows PowerShell 或其他 Linux 工作站建立兩個 SSH 連線。

Cluster A：

```bash
ssh -N -L 127.0.0.1:8081:127.0.0.1:8080 \
    username@192.168.1.101
```

Cluster B：

```bash
ssh -N -L 127.0.0.1:8082:127.0.0.1:8080 \
    username@192.168.1.105
```

Windows PowerShell 可改成單行：

```powershell
ssh -N -L 127.0.0.1:8081:127.0.0.1:8080 username@192.168.1.101
```

```powershell
ssh -N -L 127.0.0.1:8082:127.0.0.1:8080 username@192.168.1.105
```

請將 `username` 及管理 IP 改成實際環境。

之後在個人電腦可以透過以下位置存取。

| 模型 | API Base URL |
|---|---|
| Llama 3.3 70B | `http://127.0.0.1:8081/v1` |
| Llama 3.1 8B | `http://127.0.0.1:8082/v1` |

---

# 十五、Python 呼叫分散式 AI 模型

以下程式使用 Python 內建套件即可執行。

```python
import json
import time

from urllib.request import Request, urlopen


def ask_llama(port, prompt):
    url = f"http://127.0.0.1:{port}/v1/chat/completions"

    payload = {
        "model": "llama",
        "messages": [
            {
                "role": "user",
                "content": prompt
            }
        ],
        "temperature": 0.7,
        "max_tokens": 128,
        "stream": False
    }

    request = Request(
        url,
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "Content-Type": "application/json"
        }
    )

    start = time.perf_counter()

    with urlopen(request, timeout=1800) as response:
        result = json.load(response)

    elapsed = time.perf_counter() - start

    answer = result["choices"][0]["message"]["content"]

    print(f"API Port: {port}")
    print(f"Elapsed: {elapsed:.2f} seconds")
    print(answer)

    usage = result.get("usage", {})
    tokens = usage.get("completion_tokens")

    if tokens:
        print(f"Output tokens: {tokens}")
        print(f"End-to-end tokens/s: {tokens / elapsed:.2f}")


if __name__ == "__main__":

    prompt = "請說明 PostgreSQL 的 MVCC 技術原理。"

    print("=== Llama 3.1 8B ===")
    ask_llama(8082, prompt)

    print("=== Llama 3.3 70B ===")
    ask_llama(8081, prompt)
```

在已建立 SSH Tunnel 的個人電腦執行：

```bash
python3 test_llama.py
```

這樣就可以使用相同的問題，分別比較 8B 與 70B 的回答品質及整體回應時間。

---

# 十六、設定 Worker 開機自動啟動

為了避免每次重新開機後都需要手動啟動 Worker，建議在 SH87-02、03、04、06 上設定 systemd。

## 16.1 建立 Worker Service

以下以 SH87-02 為例，假設 Ubuntu 帳號為 `joseph`，請依實際帳號修改。

```bash
sudo nano /etc/systemd/system/dllama-worker.service
```

輸入：

```ini
[Unit]
Description=Distributed Llama Worker
Wants=network-online.target
After=network-online.target

[Service]
Type=simple
User=joseph
WorkingDirectory=/home/joseph/distributed-llama

ExecStart=/home/joseph/distributed-llama/dllama worker --host 10.87.0.12 --port 9999 --nthreads 4

Restart=always
RestartSec=5

NoNewPrivileges=true
PrivateTmp=true

[Install]
WantedBy=multi-user.target
```

其他 Worker 修改 `--host` 後面的 IP 即可。

| 主機 | --host |
|---|---|
| SH87-02 | 10.87.0.12 |
| SH87-03 | 10.87.0.13 |
| SH87-04 | 10.87.0.14 |
| SH87-06 | 10.87.0.16 |

## 16.2 啟動服務

先停止先前手動執行的 Worker，再執行：

```bash
sudo systemctl daemon-reload
```

```bash
sudo systemctl enable --now dllama-worker
```

## 16.3 確認狀態

```bash
sudo systemctl status dllama-worker
```

預期狀態：

```text
Active: active (running)
```

查看即時 Log：

```bash
sudo journalctl -u dllama-worker -f
```

## 16.4 日常維運指令

| 用途 | 指令 |
|---|---|
| 啟動 | `sudo systemctl start dllama-worker` |
| 停止 | `sudo systemctl stop dllama-worker` |
| 重新啟動 | `sudo systemctl restart dllama-worker` |
| 查看狀態 | `sudo systemctl status dllama-worker` |
| 查看最近 100 筆紀錄 | `sudo journalctl -u dllama-worker -n 100` |
| 取消開機啟動 | `sudo systemctl disable --now dllama-worker` |

Worker 設定完成後，日常操作主要集中在 SH87-01 及 SH87-05 兩台 Root 主機。

---

# 十七、建立簡易模型啟動腳本

由於每次輸入完整參數比較麻煩，建議在兩台 Root 上建立一個共用的啟動腳本。

```bash
nano ~/sh87-run
```

貼上以下內容。

```bash
#!/usr/bin/env bash

set -euo pipefail

cd "$HOME/distributed-llama"

case "${1:-}" in

  3b)
    m=llama3_2_3b_instruct_q40
    seq=2048
    ;;

  8b)
    m=llama3_1_8b_instruct_q40
    seq=2048
    ;;

  70b)
    m=llama3_3_70b_instruct_q40
    seq=1024
    ;;

  *)
    echo "Model: 3b / 8b / 70b"
    exit 2
    ;;
esac

d="models/$m"

args=(
    --model "$d/dllama_model_${m}.m"
    --tokenizer "$d/dllama_tokenizer_${m}.t"
    --buffer-float-type q80
    --nthreads 4
    --max-seq-len "$seq"
)

case "${2:-}" in

  local)
    ;;

  A2)
    args+=(
        --workers
        10.87.0.12:9999
    )
    ;;

  A)
    args+=(
        --workers
        10.87.0.12:9999
        10.87.0.13:9999
        10.87.0.14:9999
    )
    ;;

  B)
    args+=(
        --workers
        10.87.0.16:9999
    )
    ;;

  *)
    echo "Group: local / A2 / A / B"
    exit 2
    ;;
esac

case "${3:-}" in

  test)
    exec ./dllama inference \
        --prompt "Explain what PostgreSQL is." \
        --steps 128 \
        "${args[@]}"
    ;;

  chat)
    exec ./dllama chat "${args[@]}"
    ;;

  api)
    exec ./dllama-api \
        --host 127.0.0.1 \
        --port 8080 \
        "${args[@]}"
    ;;

  *)
    echo "Mode: test / chat / api"
    exit 2
    ;;
esac
```

確認語法及設定執行權限。

```bash
bash -n ~/sh87-run
chmod +x ~/sh87-run
```

後續即可使用以下簡化指令。

### SH87-01 操作指令

| 用途 | 指令 |
|---|---|
| 3B 單機測試 | `~/sh87-run 3b local test` |
| 3B 雙機測試 | `~/sh87-run 3b A2 test` |
| 3B 四機測試 | `~/sh87-run 3b A test` |
| 8B 單機測試 | `~/sh87-run 8b local test` |
| 8B 雙機測試 | `~/sh87-run 8b A2 test` |
| 8B 四機測試 | `~/sh87-run 8b A test` |
| 70B 四機測試 | `~/sh87-run 70b A test` |
| 70B 四機聊天 | `~/sh87-run 70b A chat` |
| 70B 四機 API | `~/sh87-run 70b A api` |

### SH87-05 操作指令

| 用途 | 指令 |
|---|---|
| 3B 雙機測試 | `~/sh87-run 3b B test` |
| 8B 雙機測試 | `~/sh87-run 8b B test` |
| 8B 雙機聊天 | `~/sh87-run 8b B chat` |
| 8B 雙機 API | `~/sh87-run 8b B api` |

---

# 十八、系統監控

## 18.1 CPU 及記憶體

```bash
btop
```

或：

```bash
htop
```

## 18.2 每秒查看記憶體

```bash
watch -n 1 free -h
```

## 18.3 查看 CPU 使用率

```bash
mpstat -P ALL 1
```

## 18.4 查看網路傳輸量

```bash
sar -n DEV 1
```

只顯示 AI 運算網卡：

```bash
sar -n DEV 1 | grep --line-buffered enp3s0
```

## 18.5 查看 CPU 溫度

```bash
sensors
```

持續監控：

```bash
watch -n 2 sensors
```

由於 SH87 是小型準系統，而且這批設備已有相當使用年限，建議特別檢查：

- CPU 散熱膏。
- CPU 散熱風扇。
- 機殼內部灰塵。
- 電源供應器穩定性。
- 長時間滿載是否發生降頻。
- 記憶體是否有異常。

## 18.6 查看 Swap 使用情況

```bash
swapon --show
```

```bash
vmstat 1
```

主要觀察 `si` 與 `so` 欄位，如果推論期間持續出現大量 Swap In、Swap Out，代表記憶體壓力可能已經影響推論效能。

---

# 十九、分散式 AI 實驗設計

由於原本研究的方向是「增加 CPU 與記憶體節點，是否可以持續提升 AI 運算效能」，建議安裝完成後，依照以下方式進行系統性實驗。

## 19.1 實驗項目

| 實驗編號 | 主機數量 | CPU 核心 | RAM | 模型 | 驗證目的 |
|---|---:|---:|---:|---|---|
| E01 | 1 | 4 | 32 GB | Llama 3.2 3B | 單機基準值 |
| E02 | 2 | 8 | 64 GB | Llama 3.2 3B | 雙機同步成本 |
| E03 | 4 | 16 | 128 GB | Llama 3.2 3B | 四機擴展性 |
| E04 | 1 | 4 | 32 GB | Llama 3.1 8B | 中型模型單機效能 |
| E05 | 2 | 8 | 64 GB | Llama 3.1 8B | 中型模型雙機效能 |
| E06 | 4 | 16 | 128 GB | Llama 3.1 8B | 中型模型四機效能 |
| E07 | 2 | 8 | 64 GB | Llama 3.3 70B | 大模型最低實驗配置 |
| E08 | 4 | 16 | 128 GB | Llama 3.3 70B | 大模型執行能力 |
| E09 | 4＋2 | 24 | 192 GB | 70B＋8B | 雙叢集同時服務能力 |

E07 建議在 E08 成功後再進行，並從較小的 Context Length 開始。

## 19.2 統一測試條件

| 項目 | 設定 |
|---|---|
| Prompt | Explain what PostgreSQL is. |
| Steps | 128 |
| Threads | 每台 4 |
| Buffer Float Type | q80 |
| Max Sequence Length | 同一模型比較時固定 |
| Network | 1 Gbps Ethernet |
| 測試次數 | 每組至少 3 次 |
| 統計方式 | 記錄各次結果及中位數 |

## 19.3 建議記錄欄位

| 實驗編號 | Tokens/s | 模型載入時間 | CPU 使用率 | RAM 用量 | 網路流量 | CPU 溫度 |
|---|---:|---:|---:|---:|---:|---:|
| E01 | 待測 | | | | | |
| E02 | 待測 | | | | | |
| E03 | 待測 | | | | | |
| E04 | 待測 | | | | | |
| E05 | 待測 | | | | | |
| E06 | 待測 | | | | | |
| E07 | 待測 | | | | | |
| E08 | 待測 | | | | | |
| E09 | 待測 | | | | | |

## 19.4 保存實驗紀錄

在 Root 主機建立紀錄目錄。

```bash
mkdir -p ~/dllama-benchmark
```

執行單機測試：

```bash
~/sh87-run 3b local test 2>&1 |
tee ~/dllama-benchmark/E01.log
```

雙機測試：

```bash
~/sh87-run 3b A2 test 2>&1 |
tee ~/dllama-benchmark/E02.log
```

四機測試：

```bash
~/sh87-run 3b A test 2>&1 |
tee ~/dllama-benchmark/E03.log
```

70B 四機測試：

```bash
~/sh87-run 70b A test 2>&1 |
tee ~/dllama-benchmark/E08.log
```

## 19.5 計算分散式加速比

假設單機為 \(T_1\) Tokens/s，使用 \(N\) 台主機為 \(T_N\) Tokens/s。

加速比（Speedup）：

\[
S(N)=\frac{T_N}{T_1}
\]

平行效率（Parallel Efficiency）：

\[
E(N)=\frac{S(N)}{N}\times100\%
\]

以下為假設數據，僅用於說明計算方式。

| 主機數量 | Tokens/s | 加速比 | 平行效率 |
|---:|---:|---:|---:|
| 1 | 2.0 | 1.00 | 100% |
| 2 | 3.2 | 1.60 | 80% |
| 4 | 5.0 | 2.50 | 62.5% |

70B 因為無法在現有單台 32 GB 主機上完整放入記憶體，可以改用雙機作為比較基準。

---

# 二十、常見問題排除

| 問題 | 可能原因 | 處理方式 |
|---|---|---|
| Illegal instruction | CPU 指令集或編譯環境不符 | 確認 AVX2，在原主機重新編譯 |
| Connection refused | Worker 尚未啟動 | 確認 9999 Port |
| Connection timed out | 防火牆或網路設定錯誤 | 檢查 UFW、IP 及路由 |
| Address already in use | 重複啟動 Worker | 使用 `ss -lntp` 確認 |
| Killed | 記憶體不足或 OOM | 降低 max-seq-len |
| 模型載入失敗 | 模型下載不完整 | 檢查容量及 SHA-256 |
| 六台無法共同推論 | 節點總數限制 | 改採 4＋2 或擴充至 8 台 |
| 四台比兩台慢 | 網路同步成本過高 | 測試 iperf3 及不同模型尺寸 |
| Worker 中途離線 | 網路、硬體或程序異常 | 重啟同組 Worker 及 Root |
| CPU 長時間高溫 | 散熱效率下降 | 檢查風扇及散熱系統 |
| API 無法連線 | API 綁定 localhost | 使用 SSH Tunnel |
| 模型回應異常 | Tokenizer 或模型版本不符 | 使用同一組官方模型及 Tokenizer |

檢查系統是否發生 OOM：

```bash
sudo journalctl -k | grep -i -E \
    'out of memory|oom-killer|killed process'
```

重新編譯：

```bash
cd ~/distributed-llama

make clean

make -j4 dllama

make -j4 dllama-api
```

---

# 附錄、模型完整性校驗

由於 70B 模型相當大，若下載期間網路中斷，建議執行以下校驗。

此程式會讀取 Hugging Face 公布的 SHA-256 及檔案長度，逐段核對官方 `launch.py` 合併後的模型，包含 Tokenizer。只需下載小型檔案資訊，無須重新下載整份模型。

在 SH87-01 執行：

```bash
cd ~/distributed-llama

export MODEL=llama3_3_70b_instruct_q40

python3 - <<'PY'
import hashlib
import os

from urllib.request import urlopen
from launch import MODELS

m = os.environ["MODEL"]

parts, tok = MODELS[m][:2]

files = [
    ("model", "m", parts),
    ("tokenizer", "t", [tok])
]

for kind, ext, urls in files:

    path = f"models/{m}/dllama_{kind}_{m}.{ext}"

    with open(path, "rb") as f:

        for url in urls:

            raw = url.split("?")[0].replace(
                "/resolve/", "/raw/"
            )

            with urlopen(raw, timeout=30) as response:

                meta = dict(
                    line.split(" ", 1)
                    for line in response.read(2048)
                    .decode().splitlines()
                )

            left = int(meta["size"])

            h = hashlib.sha256()

            while left:

                buf = f.read(
                    min(left, 4 * 1024 * 1024)
                )

                if not buf:
                    raise SystemExit(
                        "Incomplete file: " + raw
                    )

                h.update(buf)
                left -= len(buf)

            if "sha256:" + h.hexdigest() != meta["oid"]:
                raise SystemExit(
                    "Checksum failed: " + raw
                )

            print("OK", raw.rsplit("/", 1)[1])

        if f.read(1):
            raise SystemExit(
                "Unexpected trailing data: " + path
            )

print("All checks passed.")
PY
```

70B 模型正常應完成 11 個模型分片及 1 個 Tokenizer 的校驗。

若要確認其他模型，只要更換 `MODEL` 變數。

```bash
export MODEL=llama3_2_3b_instruct_q40
```

或：

```bash
export MODEL=llama3_1_8b_instruct_q40
```

---

# 二十一、未來擴充建議

依照原本希望研究分散式 CPU AI 的方向，會將後續發展規劃為四個階段。

| 階段 | 硬體配置 | 研究重點 |
|---|---|---|
| 第一階段 | 現有 6 台，4＋2 架構 | 驗證純 CPU 分散式推論 |
| 第二階段 | 擴充至 8 台、256 GB RAM | 驗證 1、2、4、8 節點擴展性 |
| 第三階段 | 升級 2.5 GbE 或 10 GbE | 分析網路對 Tensor Parallelism 的影響 |
| 第四階段 | 多模型及多服務架構 | AI Agent、模型路由及分散式協作 |

另可延伸大腦四腦葉概念，將多個模型及服務分配至不同主機群。

| 功能類比 | AI 系統功能 | 可採用技術 |
|---|---|---|
| 額葉 | 決策、規劃、任務拆解 | Llama 3.3 70B |
| 顳葉 | 語言理解及長期記憶 | Llama 3.1 8B、PostgreSQL、pgvector |
| 頂葉 | 數據分析、工具調用、空間資訊 | Python、PostGIS、分析服務 |
| 枕葉 | 影像辨識及視覺資訊處理 | OpenCV、CPU 視覺模型 |

這部分屬於應用系統的模組化設計，可以建立在本次 Distributed Llama 實驗成果之上。
