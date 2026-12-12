---
title: 杭州电信 IPTV 折腾记｜光猫显示正常，为什么一个台都收不到？
date: '2026-12-12T21:00:00+08:00'
description: 从光猫 iTV 口收不到一帧直播，到杭州电信高清和 4K 同时播放。记录三轮对照、VLAN 43 与组播 VLAN 4000 的设置，以及交换机和 OpenWrt 的接法。
tags:
  - IPTV
  - 杭州电信
  - OpenWrt
  - VLAN
  - 家庭网络
categories:
  - 技术
slug: hangzhou-telecom-iptv
legacyPath: 2026/12/12/hangzhou-telecom-iptv
comments: true
draft: false
coverImage: "/assets/blog/hangzhou-telecom-iptv/cover-ink.webp"
coverAlt: "一根红色网线接在交换机上，电视里和窗外映出相同的西湖塔影。"
---

2026 年 12 月 11–12 日 · 杭州 · 家庭网络实录

第二天下午五点二十多分，终于在电脑上解出了电视画面。我回头去看光猫后台，IPTV 那条 WAN 的接收计数只多了 **8 个包**。再看旁边 Mac 上的抓包结果，两个频道发往 5140 端口的 UDP 包加起来有 **167,334 个**。

如果前一天晚上就知道该把光猫的哪一列计数和电脑抓包放在一起看，我大概能早点睡。

事情起因很简单。家里的电信机顶盒早就坏了，也扔了。我想在极米 H3S 上看直播，偶尔也想在 Mac 上看。弱电箱到客厅能拿来接主路由 WAN 的暗线只有一根，另一根还要给 LAN 回程用。电视得接进来，宽带还得照常用。

> **给正蹲在弱电箱旁边的人**
>
> 我家这台中兴 F7015TV5，最后是在光猫里给 `3_Other_B_VID_43` 勾上 **iTV 口**，再给同一条连接填上 **组播 VLAN 4000**。电脑直连 iTV 口时不打标签。后来在路由器上建的 `eth1.20`，对应的是我自己买的交换机。

我测的是自己这条杭州电信线路的**组播直播**。点播、回看、机顶盒登录都没测。下面的 VLAN 编号来自这台光猫和我家的接线，其他线路要看实际下发的业务。文中私网地址统一换成了示例，组播地址保留当时的实测值。

## 01　能打开光猫后台，电视却一直转圈

我先把 Mac 的 USB 网卡直接接到光猫上写着 iTV 的那个口。此时还没有接新交换机，主路由也不负责收电视。普通账号登录光猫，首页显示「iTV 正常」。电脑能访问光猫，播放器里填了频道地址，等了半天，没画面。

看直播时，电脑先用 IGMP 告诉上游「我要看这个组」，这一步叫入组。在我家这条线路上，频道的音视频随后会以连续的 UDP 包送过来。排障时我把这两件事分开看。

我第一反应是怀疑 Wi-Fi。电脑的无线还连着家里的路由器，我靠它远程操作，万一播放器把入组请求送去了无线网卡呢？

所以接下来的测试，我把两条路分得很清楚。

- **有线 `en7`** 直连 iTV 口。程序指定有线接口和它的 IPv4 地址加入组播，在同一张网卡上抓包。
- **无线 `en0`** 继续承担默认路由和远程控制。没有为了测电视去关 Wi-Fi，也没把全机默认网关改到 iTV 口。

一开始我只过滤 IGMP 和 UDP，屏幕上除了几条本机发出的包，几乎没什么动静。后来我去掉抓包过滤条件，抓了约 201 秒。262 帧里有 212 帧来自其他 MAC，能看到光猫答复 ARP，管理页的 HTTP 请求也返回了 200。电脑发出去的入组报告也在，唯独四个测试组的目标 UDP 包全是零。

这次抓包帮我把问题说清楚了。**这根线能双向通信，光猫管理页面也能用，可直播流没到这台电脑。** 普通账号显示的「正常」，没有替我验证从频道到物理口这段路。

### 如果重来，我会先花两分钟做这个测试

选一条本地近期有人实测过的频道。下面两条是我这次用来对照的，一条高清，一条 4K。

| 频道 | 组播地址 | 最后实际解码 |
| --- | --- | --- |
| CCTV-1 综合 | `233.50.201.118:5140` | H.264 · 1920 × 1080 · MP2 |
| CCTV-4K | `233.50.202.110:5140` | HEVC · 3840 × 2160 · AAC |

我用 Mac 打开两个终端，**两个窗口都进入同一个新建的空目录**，每试一个频道换一个目录，方便保留各自的抓包。先用 `networksetup -listallhardwareports` 找出 USB 网卡，再用 `ifconfig en7` 看它是否为 `active`，记下 `inet` 后面的 IPv4 地址。

下面的 `en7`、光猫管理地址 `192.168.80.1` 和有线口地址 `192.168.80.2` 都要换成自己的值。如果有线口没有 IPv4 地址，先给它配置一个合适的空闲地址，避开 DHCP 地址池和其他设备，不填默认网关。光猫和家庭 LAN 在同一网段时，尤其要看清去管理地址的路由走哪张网卡。下面的命令不会改网卡配置。

**终端一，先抓包。** 看到 `listening on` 后再去终端二入组。抓包时不要登录后台或输入密码，也别把原始文件公开。

```bash
route -n get 192.168.80.1
(umask 077 && sudo tcpdump -p -ni en7 -s 160 -w - > itv-check.pcap)
```

**终端二，入组 20 秒。** 先关掉占用 5140 端口的播放器。用 Python 3.8 或更新版本，`itv_addr` 填刚才查到的**有线口 IPv4 地址**。这里测 CCTV-1。下一轮测 4K，只把 `itv_group` 改成 `233.50.202.110`，读包也会跟着换台。

```bash
itv_addr=192.168.80.2
itv_group=233.50.201.118
python3 - "$itv_addr" "$itv_group" <<'PY'
import socket
import sys
import time

local, group = sys.argv[1:3]
membership = socket.inet_aton(group) + socket.inet_aton(local)
with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
    s.bind(("", 5140))
    s.setsockopt(socket.IPPROTO_IP, socket.IP_ADD_MEMBERSHIP, membership)
    try:
        count = size = 0
        end = time.monotonic() + 20
        while (left := end - time.monotonic()) > 0:
            s.settimeout(min(1, left))
            try:
                data, _ = s.recvfrom(65535)
            except socket.timeout:
                continue
            count += 1
            size += len(data)
        print(f"{count} UDP packets, {size} bytes on port 5140")
    finally:
        s.setsockopt(socket.IPPROTO_IP, socket.IP_DROP_MEMBERSHIP, membership)
PY
```

**等 Python 退出，回终端一按 Ctrl+C。** 等抓包进程退出，再回到**刚才的终端二**读文件。两个窗口不共享变量。第一条看 IGMP 报告，第二条按秒统计目标频道的包数，第三条辅助查看 ARP 和 ICMP。

```bash
tcpdump -ennr itv-check.pcap 'igmp'
tcpdump -tt -nn -r itv-check.pcap \
  "udp and dst host ${itv_group:?请先在这个终端运行入组脚本} and dst port 5140" |
  cut -d. -f1 | uniq -c
tcpdump -ennr itv-check.pcap -c 8 'arp or icmp'
```

第二条输出的左列是包数，右列是时间戳的整数秒。**如果连续多秒都收到大量目标包，接下来就试播，检查画面和声音。** 没包的秒会跳过。输出为空时先排除文件、变量和过滤器报错，再看本轮是否收到了目标流。能否打开光猫管理页只作辅助判断。

Python 统计的是 5140 端口收到的包，别的同端口数据也可能计入。判断频道要看有线口抓到的目标组和端口。这段精简脚本让系统选择 IGMP 版本，后面的 v2、v3 对照另做了逐包校验。160 字节的截取长度够看包头，不能拿这份文件解码视频。

## 02　我把 43 和 4000 都试过了，为什么还不行？

翻杭州本地的资料时，最让人困惑的是两种看起来都说得通的做法。[杭州电信 IPTV 融合教程](https://github.com/luckyyyyy/blog/issues/75)里讲到业务 VLAN 和机顶盒入网参数，[另一篇杭州实测](https://baiyun.me/zhejiang-hangzhou-telecom-iptv)却直接把电脑接到光猫 iTV 口，配上静态地址就能看。

我没有旧机顶盒，没办法抓它开机时的包。于是从晚上一直测到第二天上午，能做的对照基本都做了一遍。

| 我当时怀疑什么 | 我怎么试 | 得到的线索 |
| --- | --- | --- |
| 频道失效 | 高清和 4K 都测，覆盖 `.201` 和 `.202` 两段 | 修改光猫前均无流，后来同样的地址能解码 |
| IGMP 版本不兼容 | 在有线口分别发 v2、v3 报告，查源地址、校验和与实际出接口 | 报告能发出，两个版本起初都没等到直播 |
| 电脑也该打运营商标签 | 试过无标签，也分别在电脑上加过 43、4000 | 修改光猫前都没收到目标媒体 |
| 少了 DHCP 鉴权 | 比较普通 Discover、模拟 Option 12 主机名和几种 Option 60 厂商标识 | 39 笔事务只见管理网 Offer，没见 IPTV 专网 Offer |

其中 18 次不带标签，18 次带 VLAN 43，另外 3 次带 VLAN 4000。我只发 Discover、观察 Offer，没有继续发 Request 或应用租约。模拟字段可以试出服务器会不会区别对待某些请求，**不能验证真实的机顶盒身份**。后来成功看直播时，电脑仍用静态地址，没提交真实 Option 60。这说明我家这两路直播可以在电脑没有先完成 IPoE 鉴权的情况下跑通，至于点播和回看需要什么，仍然没有答案。

让我回头查光猫的，是融合教程下面[一位萧山用户的实测留言](https://github.com/luckyyyyy/blog/issues/75#issuecomment-1965634218)。他把 4000 填在光猫里 43 那条连接的组播设置中。我之前也试过 4000，做法却是在电脑发出的以太网帧上加标签。**同一个数字，填的位置完全不同。**

## 03　固定电脑和频道，每次只改光猫一项

这台光猫是中兴 **ZXHN F7015TV5**，软件版本 `V4.4.0P1T1`。我先把原值记下来，尤其是宽带连接已经绑定了哪个口。没有相应权限时，可以请装维帮忙核对这三条连接，别先照抄数字新建连接。

这 8 张图都是 **12 月 12 日晚恢复供电后** 补拍的。图里能看到最终设置，前两轮的原值和计数我另记在表里。设备标识和接入设备信息已遮挡。

[![中兴 F7015TV5 的设备信息，硬件 V5.0，软件 V4.4.0P1T1](/assets/blog/hangzhou-telecom-iptv/08-model-version.png)](/assets/blog/hangzhou-telecom-iptv/08-model-version.png)

*图 1　先对一下型号和软件版本。同样叫天翼网关，菜单位置也可能不同。*

| 我的光猫上已有的连接 | 用途 | 修改前看到的状态 |
| --- | --- | --- |
| `2_INTERNET_B_VID_41` | 宽带桥接 | 已勾网口 1，正常上网，保持原样 |
| `3_Other_B_VID_43` | OTHER 桥接 | 业务已启用，没有显式勾选物理口，组播 VLAN 空白 |
| `1_TR069_VOICE_R_VID_46` | 远程管理、语音 | 保持原样 |

IGMP Snooping 和 IGMP Proxy 当时都已勾选。我没去反复切这两个开关，也没动宽带、语音、DHCP 或单独的「VLAN 绑定」映射表。

### 第一次保存，终于看见 43 有发送计数

拿到光猫的管理权限后，我打开 **网络 → 网络设置 → 网络连接**，选中 `3_Other_B_VID_43`，只勾上 **iTV** 口。保存后重新打开，确认勾选还在，组播 VLAN 依旧留空。

[![网络连接页选中 3_Other_B_VID_43，LAN 端口只勾了 iTV](/assets/blog/hangzhou-telecom-iptv/02-iptv-vlan43.png)](/assets/blog/hangzhou-telecom-iptv/02-iptv-vlan43.png)

*图 2　上面选 VID_43，下面只勾 iTV。图中的 PPPoE 是光猫桥接页的封装字段，实测电脑用静态地址就能收直播。*

这一轮终于出现了变化。43 的发送计数从上一轮的零增量变成了 13 个包。电脑这边还是没有视频。假如只做到这一步，我可能又会回去折腾 DHCP。

### 第二次保存，电脑开始收流

保留刚才的 iTV 勾选，打开 **应用 → IGMP 设置 → 组播设置**。最容易选错的是图 3 底部那个叫「宽带连接」的下拉框。我在这里选的是 **`3_Other_B_VID_43`**，然后把下面的「组播 VLAN」从空白改成 `4000`。

我按连接名末尾的 `VID_43` 来认，菜单里排第几个不重要。保存后重新打开，核对 43 仍绑着 iTV，业务 VLAN ID 还是 43，优先级还是 4，组播 VLAN 为 4000。再选回宽带 `2_INTERNET_B_VID_41`，组播 VLAN 仍留空，见图 8。

[![组播设置页选择 3_Other_B_VID_43，组播 VLAN 为 4000，IGMP Snooping 和 Proxy 均开启](/assets/blog/hangzhou-telecom-iptv/03-igmp-multicast-4000.png)](/assets/blog/hangzhou-telecom-iptv/03-igmp-multicast-4000.png)

*图 3　看最下面两行。连接名以 43 结尾，紧挨着的组播 VLAN 填 4000。*

### 三轮对照，最有用的是最后两列

电脑一直直连 iTV，静态地址不变，全程无标签。每轮依次测两个频道、两个 IGMP 版本，每个窗口约 18 秒。表中记录的是每轮约 90 秒内的计数增量。保存设置会让部分计数清零，所以每轮都重新读起点。

| 轮次 | 43 绑定 iTV | 组播 VLAN | 43 发送 / 接收包 | iTV 口下发帧 | 电脑端直播 |
| --- | --- | --- | ---: | ---: | --- |
| A · 保持原状 | 否 | 空 | 0 / 0 | 96 | 无 |
| B · 只勾端口 | 是 | 空 | 13 / 0 | 90 | 无 |
| C · 再填组播 VLAN | 是 | 4000 | 17 / 8 | 175,792 | 两路都能看 |

第三轮，光猫 iTV 物理口的发送字节增加了约 242 MB。电脑抓到了 8 条 IGMP Query，两个目标组的 `UDP/5140` 包合计 **167,334** 个。物理口、WAN 页和电脑抓包统计的对象各不相同，采样起止也略有差异，别把它们当成同一个计数器。

我随后另取完整载荷交给 FFmpeg，高清和 4K 都解出了音视频。到这一步，新交换机还没接进来。即使后面布线失败，我也已经有了一个可以随时退回去的成功样本。

> **这三轮能证明什么？** 我家这台光猫在「勾选 iTV + 关联 4000」后恢复收流。我没有做第四轮「不勾 iTV、只填 4000」，所以没法断言两项各自都不可缺。其他地区的端口模式和业务编号也可能不同。

## 04　先把电视送过交换机，最后才动宽带

装维师傅担心光猫重启后，自己做的端口复用配置会丢。他推荐宽带和电视分开走。我也想分开走，可另一根暗线已经有用了。

我让光猫继续从**两个物理口**分别出宽带和电视，在弱电箱里加一台 TP-Link TL-SG2005 Ver 3.0。交换机把两路放到同一根客厅暗线上，客厅的 OpenWrt 再分开。光猫不用在 2.5G 口额外透传一条带标签的 IPTV 业务，原来的 LAN 回程也能保留。

```text
弱电箱                                         客厅
光猫 2.5G ── 1 口 ┐
                  ├─ TL-SG2005 ── 5 口 ── 暗线 1 ── RAX3000M WAN
光猫 iTV  ── 2 口 ┘                                 ├─ eth1     → PPPoE
             3 口留给电脑测直播                      └─ eth1.20  → IPTV
             4 口留给电脑管理交换机
家庭 LAN 设备 ─────────────────── 暗线 2 ── RAX3000M LAN
```

### 四个 VLAN 号，各用在什么地方

| 编号 | 我把它用在哪里 | 从设备上看 |
| --- | --- | --- |
| 43 | 光猫里的 IPTV 业务连接 | 连接名以 `VID_43` 结尾，绑定 iTV |
| 4000 | 光猫里这条连接的组播 VLAN 字段 | 电脑直连 iTV 实收无标签 |
| 10 | 自己的交换机内部，用来分隔宽带 | 1、5 口送出的宽带帧都不带标签 |
| 20 | 自己的交换机与客厅路由器之间，用来标记直播 | 2、3 口无标签，5 口发给路由器时带 20 |

再回头看光猫，有个菜单的名字特别容易让人走错。点开「网络 → 网络设置 → VLAN 绑定」，我家电视都播起来了，这张表还是空的。用交换机给客厅这段线加上 20，光猫上不用再建一条 20 的映射。

[![光猫的用户侧 VLAN 绑定表为空，下面是新增映射的编辑区](/assets/blog/hangzhou-telecom-iptv/06-user-vlan-mapping.png)](/assets/blog/hangzhou-telecom-iptv/06-user-vlan-mapping.png)

*图 4　看上半部的列表。下半部是编辑区，选择框里默认显示的 46 没有加入表中。*

我选择保留宽带原来的无标签接法。这样主路由一直在 `eth1` 上拨号。万一交换机配错，**把去客厅 WAN 的暗线从 5 口拔下，插回光猫 2.5G 口**，宽带就可以回到原来的接线方式。

### TL-SG2005 端口表

我先让交换机脱离现网，电脑直连 4 口做管理。启用 802.1Q VLAN 后，下面是我保存并重新登录核对的结果。PVID 决定无标签帧进入端口后划到哪个 VLAN，后两列写的是帧离开交换机时的样子。

| 端口 | 接什么 | PVID | 出口无标签 | 出口带标签 |
| --- | --- | ---: | ---: | ---: |
| 1 | 光猫 2.5G 宽带口 | 10 | 10 | — |
| 2 | 光猫 iTV 口 | 20 | 20 | — |
| 3 | 电脑临时测直播 | 20 | 20 | — |
| 4 | 电脑管理交换机 | 1 | 1 | — |
| 5 | 客厅 WAN 暗线 | 10 | 10 | 20 |

我让电脑一直插在 4 口，按这个顺序核对。

1. **先确认管理口可用。** 4 口保持 VLAN 1 无标签、PVID 1。假设管理地址是 `192.168.90.1/24`，电脑用同网段的空闲地址，确认能从 4 口登录。
2. **再分配业务口。** 按上表建 VLAN 10、20，设置成员和 PVID。5 口的 10 选 Untagged，20 选 **Tagged**，PVID 为 10。
3. **回到默认 VLAN 1 再查一遍。** 这台五口交换机上，VLAN 1 只留 4 口。把仍在其中的 1、2、3、5 口移出，确认它们在 VLAN 1 都是非成员。只查 PVID 容易漏掉旧的成员关系。
4. **确认配置已写入 Flash。** 如果固件把「应用」和「保存配置」分开，记得再保存一次。我退出后从 4 口重新登录，把三个 VLAN 的成员、出口标签和五个口的 PVID 逐项对回上表，再去接线。

这台是千兆交换机，光猫上写着 2.5G，接完这段链路实际协商的是千兆全双工。

### 3 口、5 口、最后才是 1 口

1. **先接 2 和 3。** 光猫 iTV 接 2，电脑接 3，沿用直连成功时的无标签测法。两个频道都能播。六个测试窗口共收到 250,959 个 RTP 包，全部无标签。
2. **把电脑移到 5。** 这次让电脑收发带 VLAN 20 的帧。四个窗口共收到 167,326 个目标 RTP 包，全部是单层 20。没有测试工具时，可以让支持 802.1Q 的电脑通过 VLAN 20 子接口入组，别给父子接口同时配同一个 IP。我实际用的是直接构造带标签帧的独立测试。
3. **最后再切宽带。** 拔掉 5 口的电脑，把原本直插光猫的客厅 WAN 暗线接到 5 口。再用短网线把光猫 2.5G 口接到 1 口。这里宽带会短暂掉线，等 PPPoE 重新上线。

我最满意的其实是 3 口。以后哪天没画面，拿台电脑往旁边一插，就能判断直播到没到弱电箱，不用先拔掉家里的宽带。

## 05　OpenWrt 负责收组播，屋里用 HTTP 看

客厅是 RAX3000M NAND，跑 Kwrt。下面摘的是这次实际起作用的配置，地址按示例改写。不同固件的 WAN 设备名可能不同，先用 `ifstatus wan` 和 `ip -d link show` 核对。先备份原配置，已有同名段就编辑原段，不要整段重复追加。

### 宽带留在原接口，电视单独建一个接口

`/etc/config/network` 里保留原来的 PPPoE 配置，只给 IPTV 新建 VLAN 设备和静态接口。不要把 `eth1.20` 加到家庭 LAN 桥里。

```uci
config device 'dev_iptv20'
    option type '8021q'
    option ifname 'eth1'
    option vid '20'
    option name 'eth1.20'

config interface 'iptv'
    option device 'eth1.20'
    option proto 'static'
    option ipaddr '10.77.20.2'
    option netmask '255.255.255.0'
    option defaultroute '0'
    option peerdns '0'
```

这个地址用在独立的 IPTV 网段，没给它填网关。先确认和家里的 LAN、VPN、光猫管理网都不重叠。我家宽带走的是 5 口无标签那一路，没在 `eth1.10` 上拨号。

### 只把组播交给路由器本机

`/etc/config/firewall` 中给 IPTV 单独建区域。路由器上的进程负责入组和收流，所以允许 IGMP 和目的为 IPv4 组播地址的 UDP 到本机。没有给 IPTV 到 LAN 新增整区转发。

```uci
config zone 'zone_iptv'
    option name 'iptv'
    list network 'iptv'
    option input 'REJECT'
    option output 'ACCEPT'
    option forward 'REJECT'

config rule 'rule_iptv_igmp'
    option name 'Allow-IPTV-IGMP'
    option src 'iptv'
    option proto 'igmp'
    option target 'ACCEPT'

config rule 'rule_iptv_mcast'
    option name 'Allow-IPTV-Multicast'
    option src 'iptv'
    option proto 'udp'
    option dest_ip '224.0.0.0/4'
    option target 'ACCEPT'
```

**顺带踩过一个光猫管理的坑。** 为了在家里查看光功率，我还从 `eth1` 单独接了光猫管理网，只允许 LAN 到光猫管理地址的 HTTP 和 ICMP。这是可选项。我的固件在 PPPoE 未上线时生成防火墙规则，可能把 `wan` 回退到物理口 `eth1`。我在 WAN 区加了 `list device '!eth1'`，让它不匹配底层管理口，正常拨号仍匹配 `pppoe-wan`。掉线分支用模拟状态生成规则并检查过。若你的 WAN 直接在物理口拿地址，不要照搬这条排除规则。

### rtp2httpd 的两个方向别写反

主路由安装了 [rtp2httpd](https://github.com/stackia/rtp2httpd) 和对应的 LuCI 插件。我用的服务版本是 `3.17.2-r4`。上游指定 `eth1.20`，监听地址只填家庭 LAN 地址。下面假设主路由是 `192.168.30.1`。

频道表参考 [浙江电信组播列表](https://github.com/LionixQ/Zhejiang_Telecom_IPTV)，在路由器本地保存成 `/etc/rtp2httpd/zhejiang.m3u`。我那份有 133 个条目。第一次可以只放这两路，确认管用再加整张表。

```m3u
#EXTM3U
#EXTINF:-1,CCTV-1 综合
udp://233.50.201.118:5140
#EXTINF:-1,CCTV-4K
udp://233.50.202.110:5140
```

我在 `/etc/config/rtp2httpd` 里用下面几项把上游接口、频道表和播放页连起来。

```uci
config rtp2httpd
    option disabled '0'
    list listen '192.168.30.1:5140'
    option upstream_interface 'eth1.20'
    option external_m3u 'file:///etc/rtp2httpd/zhejiang.m3u'
    option external_m3u_update_interval '7200'
    option player_page_path '/player'
    option status_page_path '/status'
```

这里有两个 5140。频道表里的 `udp://` 指向上游组播，抓到的 UDP 包里装着 RTP。播放器订阅的是路由器提供的 `http://` 地址。只在家庭 LAN 内使用，不做公网端口映射。

### 配置写完，怎么确认电视真的能看？

先把 `listen` 和下表网址里的 `192.168.30.1` 都换成主路由的实际 LAN 地址，确认频道文件也放到了 `external_m3u` 指定的位置。保留一条能进后台的 LAN 连接，等家里方便短时断网、停播时再应用。

用 LuCI 的话，在改过的页面点「保存并应用」，等网络恢复后检查接口和规则，再从局域网试播。手工编辑了 `/etc/config/` 下的文件，可以按顺序处理改过的服务。每一步确认正常再往下走，只改了播放服务就跳过前两步。

1. **网络。** 用 `service network reload` 应用[网络配置](https://openwrt.org/docs/guide-user/network/network_configuration)。等接口上线，检查 `ifstatus wan`、`ifstatus iptv` 和 `ip route show default`。按我家的接法，两个接口都应显示 `"up": true`，IPTV 走 `eth1.20`，默认路由仍走 `pppoe-wan`。宽带没恢复就先停在这里，核对接线和原配置。
2. **防火墙。** 我这台 Kwrt 用 fw4。先跑 `fw4 check`，有报错先修正。检查通过后用 `/etc/init.d/firewall reload` [应用规则](https://openwrt.org/docs/guide-user/firewall/firewall_configuration)。再用 `nft list table inet fw4` 确认实际规则把 `eth1.20` 的入站流量送到 IPTV 区，并能找到允许 IGMP 和组播 UDP 的两条规则。
3. **播放服务。** 按 [rtp2httpd 快速上手](https://rtp2httpd.com/guide/quick-start) 执行 `/etc/init.d/rtp2httpd restart`。回到家里连 Wi-Fi 的电脑，从下表的地址开始验收。

| 在哪里用 | 示例地址 |
| --- | --- |
| Mac 上的 APTV、极米上的 TiviMate | `http://192.168.30.1:5140/playlist.m3u` |
| 浏览器先试播 | `http://192.168.30.1:5140/player` |
| 看服务有没有客户端在取流 | `http://192.168.30.1:5140/status` |

我先打开 `/playlist.m3u`，确认能找到刚加的两路。再开 `/player` 播 CCTV-1，另开一个标签页看 `/status` 有没有对应客户端在取流。等高清画面和声音都稳定了，再切 CCTV-4K。**列表能下载，只能说明拿到了频道表。真正的验收是点开频道，持续看到画面、听到声音。**

第一次在投影上看到 4K 频道时，右边节目单还是一片「无信息」。既然画面已经出来了，这时就别再去改 VLAN 了。上面那份只含两个频道的最小清单没有节目预告。要显示节目单，还得配好 EPG 来源和频道对应关系，再让播放器更新。`7200` 秒是服务重读外部列表的间隔，播放器刷新 EPG 另算。

## 06　最重要的一次验收，发生在收拾弱电箱之后

换线成功后，我想把弱电箱里那堆线收拾一下，就把**光猫和交换机**都断了电。主路由和 NAS 还开着。装维师傅之前提醒过重启可能丢配置，这次正好看看会发生什么。

18:14:31，以太网重新协商到千兆全双工。中间等了两次 PADO 超时，没有手动重拨。18:15:45，PPPoE 自己上线了。**从网线链路恢复到拨号成功，用了 74 秒。**

接着从局域网读取路由器生成的播放列表，依次拉三路 HTTP 流，用 FFmpeg 实际解码音视频。下表是 HTTP 载荷的平均码率，和前面直接抓到的组播包分开统计。

| 频道 | 断电前 | 复电后 | 复电后解码时长 |
| --- | ---: | ---: | ---: |
| CCTV-1 综合 | 9.01 Mbps | 9.01 Mbps | 16 秒 |
| CCTV-4K | 39.99 Mbps | 40.01 Mbps | 20 秒 |
| 浙江卫视 4K | 40.02 Mbps | 40.01 Mbps | 32 秒 |

三路都返回了 HTTP 200，也都解出了声音和画面。后续 77 次 WAN 采样均在线，14 次外网 HTTPS 请求全部成功。短测期间没看到 TS 连续计数跳变，但 `eth1.20` 的 `rx_dropped` 增加了 60，没定位到具体报文，不能说整条链路零丢包。

### 晚上再进光猫，下午改的两项还在吗？

宽带和直播自动恢复后，我还想确认光猫究竟保存了什么。下午的管理会话早就退出了。晚上八点四十多分，我重新登录光猫，把业务总览和物理口状态并排一看，终于对上了后台和机身上的两套名字。

[![业务总览列出上网走网口 1，iTV 走网口 2，对应 VID_43](/assets/blog/hangzhou-telecom-iptv/01-wan-overview.png)](/assets/blog/hangzhou-telecom-iptv/01-wan-overview.png)

*图 5　业务总览里，iTV 的可用端口是网口 2。*

[![网口 1 与 iTV 已连接设备，网口 3 和 4 未连接](/assets/blog/hangzhou-telecom-iptv/05-ethernet.png)](/assets/blog/hangzhou-telecom-iptv/05-ethernet.png)

*图 6　物理口列表里，第二个口标着 iTV。*

我又分别点开 43 和 41。**43 仍然只勾选 iTV，组播 VLAN 仍为 4000**，就是前面图 2、图 3 拍到的状态。IGMP Snooping 和 IGMP Proxy 也都还开着。宽带 41 的两页恰好可以拿来对照。

[![宽带 2_INTERNET_B_VID_41 仍然只绑定网口 1](/assets/blog/hangzhou-telecom-iptv/04-internet-vlan41.png)](/assets/blog/hangzhou-telecom-iptv/04-internet-vlan41.png)

*图 7　宽带桥接保留在网口 1，VLAN ID 为 41。*

[![组播设置中选中宽带 41 时，组播 VLAN 为空](/assets/blog/hangzhou-telecom-iptv/07-igmp-internet-blank.png)](/assets/blog/hangzhou-telecom-iptv/07-igmp-internet-blank.png)

*图 8　选回宽带 41，下面的组播 VLAN 就是空的。*

这次断电后，光猫保留了我们改过的两项设置。交换机的完整 VLAN 表我没有再逐项核对。以后运营商如果重新下发业务配置，这些值还能不能保留，得等那时再看。

## 07　下次没画面，我会按这个顺序查

| 卡在哪一步 | 下一步只做这一件事 |
| --- | --- |
| 电脑直连 iTV，没看到 IGMP Report | 查入组使用的网卡和本地地址，尤其是同时连着 Wi-Fi 时 |
| 有 Report，没有目标 UDP | 查业务 WAN 绑定的物理口、组播 VLAN 和线路开通状态 |
| 直连能看，交换机 3 口不能看 | 查 2、3 口是否都属于 VLAN 20，PVID 是否为 20，出口是否无标签 |
| 3 口能看，客厅不能看 | 查 5 口是否带 20，再查主路由 VLAN 的父设备和入口防火墙 |
| `eth1.20` 有组播，播放器没画面 | 查 rtp2httpd 上游接口、频道表、LAN 监听地址和实际解码 |
| 已有画面，节目单为空 | 查 EPG 来源、频道匹配和播放器刷新 |
| 一改线宽带也掉了 | 先把客厅 WAN 暗线插回光猫宽带口，恢复上网再排查 |

还没拿到管理权限时，如果只有一次机会和装维师傅沟通，我会把最初那段很长的「我想怎么做单线复用」换成下面这几句。

> 师傅，我电脑直接接光猫 iTV 口，能打开光猫页面，后台也显示正常。电脑发了入组请求，但没收到直播流。能不能帮我看一下，电视业务绑的是哪个口，那条连接的组播 VLAN 有没有下发？方便的话，能用正常开通的盒子在这个口试一下直播吗？

折腾完这两天，最值得保留下来的东西，除了路由器备份，就是交换机上那个空着的 3 号口。下次电视转圈，我知道第一根网线该插哪儿了。
