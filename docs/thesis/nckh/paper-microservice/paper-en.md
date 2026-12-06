% Nguồn bài báo NCKH 3 (IEEE, short paper ≤ 5 trang). Dựng Word: node ai-notes/nckh-microservice/paper/build-paper.mjs
% Cú pháp riêng: *chữ* = in nghiêng; X_{ok} = chỉ số dưới. "% " là ghi chú, không in.
% Một RQ: lời gọi đồng bộ (qua gateway và giữa các service) giới hạn hiệu năng và khả năng mở rộng ra sao.
% Giọng văn (PO chốt 14/11/2026): KHÔNG dùng đại từ nhân xưng (we, I, you, our, us, he, she).
% Chủ ngữ là "This study", thành phần hệ thống, hoặc câu bị động; vẫn là báo cáo kỹ thuật thực tế, nói thẳng kết quả âm.
% Số liệu: đợt đo lại 12/2026, thẩm quyền là ai-notes/nckh-microservice/out/contract/g1-verdict.md; khóa exp/variant/cond/metric trỏ vào summary.md, results.csv cùng thư mục.
% E1, E2 = thí nghiệm G; E3 = B; E4 = R; E5 = F.
% Tài liệu tham khảo đã kiểm ngày 14/11/2026 qua OpenAlex, Crossref, RFC Editor; [5], [6], [8], [9], [12], [13] kiểm ngày 02/12/2026 (out/writing/refs-candidates.md).
% 03/12/2026: giới hạn 15 nguồn → bỏ 3 bản arXiv chưa bình duyệt (Katole 2026, Winchester 2025, Mohammad 2025), đánh số lại.
% 03/12/2026 (quy định của thầy): ≤ 5 trang; mục theo Abstract / Methodology / Experiments / Results / Conclusion;
% bảng ≤ 4 cột, giải thích hình/bảng viết ngay bên dưới; bỏ Bảng II cũ (gateway) và Bảng V cũ (dừng service) thành chữ;
% bảng CPU chỉ giữ 50 VU; bỏ câu suy đoán (số TIME-WAIT và lưu ý hai phía, hàng đợi kết nối, lỗi in trên 2 dòng).

TITLE: Measuring the Cost of Synchronous Calls in a Small Microservice Back End for a Badminton Platform

AUTHORS: Chi Tien Tran, Tuan Anh Nguyen, and Nam Huynh

% nguồn: E1/base/target=health;route=*;upstream=ip;rps=100/p50_ms (Δ ghép cặp theo run)
% nguồn: E2/base/target=health;route=gateway;rps=200/err_pct ; rps=300/err_pct, cpu_mean_pct.gateway, cpu_total_pct
% nguồn: E3/base/N=200;mode=*/p50_ms (tỉ số ghép theo run)
% nguồn: E4/base/n=1;vus=50,100;m=22;accounts=1/throughput_rps ; n=4;vus=50,100,200/throughput_rps, err_pct
% nguồn: E4/acct2/n=4;vus=50;m=22;accounts=2/throughput_rps, err_pct ; so với E4/base cùng ô (5,8 lần: g1-verdict H5)
% nguồn: E5/base/phase=down;killed=*/groups_ok_n
ABSTRACT: COURTIN, a badminton court booking and matchmaking platform, was built as five services behind a gateway so that busy parts could be scaled on their own. This study asks how synchronous calls, through the gateway and between services, limit performance and horizontal scalability in the COURTIN back end. The production code ran on one laptop with seeded data, five times per condition, in four experiments: the gateway hop, batched calls, copies of the matchmaking service, and one stopped service. At low load, the gateway added about 1.7 milliseconds but opened a new connection for every request. Under steady load, failures began at 200 requests per second and reached 24 percent at 300, while the gateway used under 5 percent of the processor. Batching 200 record fetches into one call was 7.0 times faster. Extra copies of matchmaking did not help: one copy served 36 to 39 requests per second at moderate load, four copies 7 to 12, with 77 to 88 percent of requests failing. Calls to the account service, one per listed match, were refused or timed out while its processor use fell. In a diagnostic run with four copies and 50 virtual users, a second account process cut failures to 0.4 percent and raised throughput 5.8 times, to about the one-copy level. With one service stopped, three or four of five function groups kept working. In COURTIN, copies of a service did not help while a service it calls synchronously could not accept the extra calls.

% nguồn: E4/base/n=4;vus=50,100,200;m=22;accounts=1/throughput_rps ; n=1;vus=50,100/throughput_rps ; E4/acct2/n=4;vus=50/throughput_rps ; E2/base/target=health;route=gateway;rps=300/err_pct, cpu_mean_pct.gateway
IMPACT: Small teams often choose microservices to scale one busy part alone. On COURTIN, this did not work out of the box. A list endpoint that called another service once per item held four copies to 7 to 12 requests per second, against 36 to 39 for one copy at moderate load. A second copy of the called service removed most of that loss, but only back to about the one-copy level. A gateway left on default proxy settings began to fail under steady load with a largely idle processor. Neither problem appears to be inherent in microservices: one was traced to a proxy setting, the other to a synchronous dependency multiplied by a call pattern. Load tests, error codes, and counts of connections and internal calls exposed both, and other teams can run these checks before relying on scaling a single service. The suggested fixes remain untested.

KEYWORDS: Microservices, performance evaluation, scalability, service dependency, synchronous communication

# INTRODUCTION

% nguồn: kiến trúc hệ thống (5 service + gateway), docs/architecture/system-architecture.md
COURTIN is a platform for badminton players in Vietnam. Players book courts, find opponents, and pay match fees on it. The back end is split into five services behind one gateway: account, venue-booking, finance, matchmaking, and community. The split was chosen so that each part could be deployed and scaled separately [1].

% nguồn: số của tài liệu [2]
The catch is that every split turns a function call into a network call. Blinowski *et al.* built four versions of one application and found the monolith faster on a single machine [2]. Such studies compare whole systems. COURTIN needed a narrower answer: which calls inside the running system cost the most, and whether those calls block scaling.

This study therefore has one research question: how do synchronous calls, through the gateway and between services, limit the performance and the horizontal scalability of the COURTIN back end?

Fan-out and dependency bottlenecks are known from large systems [3]–[5]. This study adds evidence from a small production code base: a test setup that starts the real services and measures each call path on its own, results from four experiments, and causes traced in error codes, logs, and library code, with one suspected bottleneck tested by a second account process. Section II reviews related work, Section III describes the method, Section IV the data and the experimental design, Section V the results and their evaluation, and Section VI concludes.

# RELATED WORK

Gan *et al.* built DeathStarBench, a set of microservice applications, and found that network processing and waiting on other services take a large part of each request [3]. Traces from Alibaba show that one user request fans out into a tree of service calls and that a few hot services appear in many of those trees [4]. At Meta, traces were found to be far wider than deep, and large traces owed their size to the number of calls, partly because data were split into many pieces [5]. A proxy placed between services also has a price: for service mesh sidecars, the added latency and processor use depended strongly on configuration and workload [6].

Taibi *et al.* collected microservice anti-patterns from interviews with practitioners, and many of them concern how services depend on and call each other [7]. Fetching a list and then making one more call per item resembles the N+1 problem of database-backed applications, for which Turcotte *et al.* proposed automated refactoring [8]. Meijer *et al.* tested performance design patterns in microservices, including gateway aggregation; in their experiments the aggregating gateway did not become the bottleneck, and the bottleneck moved with the mix of request types [9]. Timeouts, retries, and circuit breakers are the common protections for synchronous calls. Aderaldo *et al.* tested retry and circuit breaker patterns under controlled failure rates: the patterns took load off the failing service but slowed the application as failures grew [10]. COURTIN uses none of these protections yet, so the numbers here show what a plain synchronous design does.

# METHODOLOGY

## System Under Test

Every service is an Express application written in TypeScript. Each runs as its own Node.js process and owns one PostgreSQL schema. Redis holds locks and sessions, and RabbitMQ carries events that do not need an answer within the same request. The web client sends every request to the application programming interface (API) gateway, which picks a service by the path prefix and forwards the request. The gateway does nothing more; each service checks the access token itself.

FIGURE: docs/thesis/nckh/paper-microservice/fig/fig1-architecture.png | 3.5 | Fig. 1. Call paths measured in this study. G: gateway hop. B: batched against item-by-item calls. R: copies of matchmaking.

% nguồn: g1-verdict mục 1, diễn giải H5 (services/matchmaking-service/src/clients/account.ts: fetch không đặt timeout, không giới hạn kết nối)
Fig. 1 shows the path tested most: the public match list (GET /matches), served by matchmaking. For one request, matchmaking reads its own tables, makes one batched call to venue-booking for the court and time of every listed match, and then calls account once per match to get the organizer's profile. The account calls are issued in parallel, and the account client sets no application timeout and no limit on connections. Finance and community are not on this path. They appear only in the test where one service is stopped.

## Measures

For a run of length *T*, throughput is

EQUATION: X = N_{ok} / T | 1

where *N*_{ok} is the number of responses with a Hypertext Transfer Protocol (HTTP) status below 400. The median (p50) and 95th percentile (p95) latency of those responses and the share of failed requests are also reported. The cost of the gateway hop is

EQUATION: Δ_{gw} = p50_{gateway} − p50_{direct} | 2

that is, the difference between the same request sent through the gateway and sent straight to matchmaking, paired by run. With *n* copies of matchmaking, speedup and efficiency are

EQUATION: S(n) = X(n) / X(1),  E(n) = S(n) / n | 3

where *X*(*n*) is the mean throughput over runs, so *E*(*n*) = 1 means each extra copy adds a full copy's throughput. A match list with *m* matches makes

EQUATION: c = 1 + m | 4

internal calls: one batched call to venue-booking and *m* calls to account.

% nguồn: ai-notes/nckh-microservice/load/lib.mjs (thang CPU); E0/base/host=laptop/logical_cores
Processor (CPU) use is given as a share of the whole machine, so one fully busy logical thread out of eight equals 12.5%.

# EXPERIMENTS

## Environment

All runs used one laptop (Table I). The services ran from the compiled build in production mode, and the load generator, a purpose-built Node.js script that could start, stop, and copy services during a run, ran on the same machine. To limit contention, the service processes and the load generator were pinned to separate processor threads and the containers were capped; the Docker virtual machine itself could not be pinned.

% nguồn: E0/base/host=laptop/{logical_cores,total_mem_gb,power_plan,ephemeral_port_start,ephemeral_port_count,tcp_timed_wait_delay_s,docker_cpus.*}
% nguồn: results.csv cột commit (3db1d8a); run-1..6 *.ps1 NCKH_SVC_MASK=0x3F, NCKH_LOADGEN_MASK=0xC0
TABLE: TABLE I | TEST ENVIRONMENT | 24,76
| Item | Setting |
|---|---|
| Machine | Intel Core i7-6820HQ, 4 cores and 8 threads, 7.9 GB memory, Windows 10, High performance power plan |
| Software | Node.js 22.18, PostgreSQL 16.15, Redis 7.4, RabbitMQ 3.13 in Docker |
| Code | COURTIN commit 3db1d8a, compiled, production mode |
| CPU limits | Services on threads 0–5, load generator on threads 6–7; containers: PostgreSQL 2 CPUs, Redis 0.5, RabbitMQ 0.5 |
| Ports | 16 384 dynamic ports (49152–65535); TIME-WAIT 120 s (Windows default) |

## Data Collection and Structure

% nguồn: g1-verdict mục 2, dòng "Bảng I — dữ liệu" (22 trận, 0 trận kẹt, 317 booking, dùng 313, 82 bảng trong 5 schema) ; g1-verdict H8 ; g1-verdict mục 2 dòng (4) (m = 22)
The database had 82 tables in five schemas, one per service. The 22 open matches were created through the real API, the same way a player creates one: hold a court, create the match, and pay the deposit from a wallet. None was skipped or left stuck, and the public match list returned all 22, so every match list request had *m* = 22. Of the 317 bookings in the database, 313 passed a response check and were used in B.

% nguồn: ai-notes/nckh-microservice/load/lib.mjs (openLoop, closedLoop: trạng thái, độ trễ, mã lỗi; startResourceSampler 1000 ms; startDockerSampler; countTimeWait) ; logerr_* trong results.csv
% nguồn: results.csv (10 cột) ; g1-verdict mục 0 (5 642 dòng + 10 dòng E0)
Data were collected in three ways during each run. The load generator recorded the status, latency, and error code of every request after the warm-up. A sampler read the processor time and memory of every service process and container, and the processor use of the whole machine, about once per second; in G, it also counted connections in the TIME-WAIT state. After the run, the error lines in each service log were counted by error code. Each run was then reduced to one value per measure, and each value was stored as one row with ten fields: experiment, setting, condition, run, measure, value, unit, code commit, environment, and note. The data set holds 5 642 such rows and 10 rows that describe the machine.

## Experimental Design

% nguồn: ai-notes/nckh-microservice/load/exp-*.mjs (5 lần, khởi động lại sạch mỗi lần)
The design follows Papadopoulos *et al.* [11]: repeat every condition, keep the warm-up out of the numbers, shuffle the order of conditions with a fixed seed, and keep every raw record. Every condition ran five times, each on freshly started services.

% nguồn: ai-notes/nckh-microservice/load/exp-gateway.mjs (tham số mặc định), lib.mjs openLoop; E1/base/*, E2/base/* (cond rps) ; g1-verdict mục 2 dòng IV-B (G)
- G, gateway hop. An open-loop generator issues requests at a fixed rate without waiting for earlier answers; open and closed load models can give very different results [12]. Latency was timed from the actual send, so, unlike wrk2 [13], the script does not correct for requests sent late. First, a health check that does not touch the database (100 requests/s) and the match list (20 requests/s) were sent for 30 s after a 5-s warm-up, both through the gateway and straight to matchmaking, with services reached by Internet Protocol (IP) address; the measure is *Δ*_{gw}. Second, health checks were sent through the gateway at a steady 100, 200, 300, and 400 requests/s for 150 s each, in shuffled order, each step starting after the TIME-WAIT connections of the previous step had been released; the measures are failures by type, p95 latency, and CPU use.
% nguồn: ai-notes/nckh-microservice/load/exp-batch.mjs (tham số mặc định) ; g1-verdict mục 2 dòng IV-B (B)
- B, batched against item-by-item calls. *N* booking contexts, with *N* = 1, 10, 50, 100, and 200, were fetched straight from venue-booking with one batched request or with *N* parallel single requests. Each case was timed 200 times after 20 warm-up fetches; the measure is the median time and the ratio of the two modes.
% nguồn: ai-notes/nckh-microservice/load/exp-replicas.mjs ; lib.mjs startStack (accountPorts) ; g1-verdict mục 2 dòng IV-B (R)
- R, copies of matchmaking. Matchmaking ran as 1, 2, and 4 copies, and match list requests were sent to the copies in turn, bypassing the gateway. The load came from 50, 100, and 200 virtual users (VUs), each sending its next request as soon as the last one returned, for 30 s after a 5-s warm-up; this closed-loop load probes capacity. In the base setting, every other service ran as one copy. To test whether account is the bottleneck, a second setting (acct2) repeated 2 and 4 copies with two account processes, matchmaking copy *i* calling account process *i* mod 2. The measures are throughput, failures, and CPU use per process.
% nguồn: ai-notes/nckh-microservice/load/exp-fault.mjs (tham số mặc định) ; g1-verdict mục 2 dòng IV-B (F)
- F, one service stopped. Each service was stopped in turn, in an order shuffled for every run, 20 requests were sent through the gateway to one typical endpoint of each of the five services, called function groups below, and the service was then restarted. The measures are the groups still working and the time from restart to the first successful request.

An early closed-loop pilot of G ran out of connections for reasons unrelated to the hop and is not reported.

% nguồn: ai-notes/nckh-microservice/contract/analyze-contract.mjs ; g1-verdict mục 0 và mục 3 (Statistics)
The unit of analysis is the run: each run yields one value of each measure, and results are written as mean ± standard deviation (SD) over five runs. The 95% confidence intervals (CIs) come from the *t* distribution with four degrees of freedom and were checked against a bootstrap that resamples whole runs 10 000 times. *Δ*_{gw} and the ratio of item-by-item to batched time are computed within each run before averaging. For *S*(*n*), a ratio of two means, the bootstrap interval is reported. Requests within a run are not independent samples, so no per-request significance test is used.

# RESULTS

## The Gateway Hop

% nguồn: E1/base/target={health,list};route={direct,gateway};upstream=ip/p50_ms, Δgw ghép theo run (CI t) ; target=list;rps=20/err_pct ; g1-verdict H1 (≈ 4,5 %)
At low load, a health check took 1.02 ± 0.05 ms when sent directly and 2.76 ± 0.05 ms through the gateway, so the hop added *Δ*_{gw} = 1.74 ms [1.63, 1.84]. For the match list, 39.03 ± 0.76 ms against 40.80 ± 0.61 ms gave 1.77 ms [0.69, 2.85], about 4.5% of the request. No request failed.

FIGURE: docs/thesis/nckh/paper-microservice/fig/fig2-gateway-breakpoint.png | 3.5 | Fig. 2. Health checks sent through the gateway at four sustained rates: (a) p95 latency and (b) failed requests.

% nguồn: E2/base/target=health;route=gateway;rps=100,200,300,400/err_pct, p95_ms
% nguồn: E2/base/target=health;route=gateway;rps=200,300/errno_EADDRINUSE_n, status_502_n (tổng 5 run)
% nguồn: E2/base/target=health;route=gateway;rps=300/cpu_mean_pct.gateway, cpu_total_pct
In Fig. 2, the small dots are the five runs at each rate, the black marker and bar give their mean and 95% *t* CI, and the number in (b) is the mean failure rate. At 100 requests/s, no request failed in any run. Failures began at 200 requests/s, at 0.46% [−0.13, 1.05], an interval that still includes zero, were clear at 300 with 24.16% [20.85, 27.47], and reached 40.18% [37.85, 42.51] at 400. Mean p95 latency rose from 31.0 ± 0.9 ms to 96.0 ± 3.0, 175.2 ± 7.2, and 307.4 ± 48.2 ms. At 300 requests/s, the five runs together logged 51 310 EADDRINUSE errors at the load generator and 3 052 HTTP 502 responses from the gateway; at 200, the counts were 625 and 67. The gateway used 4.0% of the CPU and the whole machine 23.7%, so computing power was not the limit.

% nguồn: phép dò kết nối 13/11 trên cùng code gateway (load/probe-connection-header.mjs; g1-verdict mục 0 và mục 3)
% nguồn: E0/base/host=laptop/ephemeral_port_count, tcp_timed_wait_delay_s
The errors point to connections. In an earlier probe of the same gateway code, 20 requests sent through the gateway on one keep-alive client connection used 20 Transmission Control Protocol (TCP) connections, and every answer carried "Connection: close"; sent straight to matchmaking, they used one. The proxy library turns connection reuse off when no connection agent is set. HTTP/1.1 keeps connections open by default [14], so this is an unchanged default, not a protocol limit. Each closed connection then holds a port in the TIME-WAIT state [15], for 120 s on the test machine, which has 16 384 dynamic ports. Together with the error codes and the idle CPU, this is consistent with exhaustion of dynamic ports. A keep-alive agent was not tried, so that remedy is unverified.

## Batched Against Item-by-Item Calls

% nguồn: E3/base/N={1,10,50,100,200};mode={single,batch}/p50_ms (tỉ số ghép theo run, CI t)
TABLE: TABLE II | TIME TO FETCH N BOOKING CONTEXTS (MS, MEAN ± SD OF FIVE RUN MEDIANS) | 10,28,26,36
| N | Item by item | Batched | Ratio [95% CI] |
|---|---|---|---|
| 1 | 6.9 ± 1.0 | 6.7 ± 1.0 | 1.03 [0.89, 1.18] |
| 10 | 17.7 ± 7.0 | 9.9 ± 0.2 | 1.77 [0.95, 2.60] |
| 50 | 67.9 ± 15.3 | 16.0 ± 0.3 | 4.24 [3.06, 5.43] |
| 100 | 124.3 ± 6.2 | 23.1 ± 0.6 | 5.37 [5.07, 5.67] |
| 200 | 253.5 ± 15.9 | 36.1 ± 1.5 | 7.03 [6.81, 7.24] |

% nguồn: E3/base/N=*;mode=*/p50_ms (độ dốc từ trung bình: g1-verdict H3) ; N=10 CIb [1.39, 2.38]
% nguồn: E3/base/N=200;mode=single,batch/bytes_per_fetch (g1-verdict H3)
In Table II, the ratio is the item-by-item time divided by the batched time, computed within each run. Item-by-item fetching grew by about 1.24 ms per item and one batched request by about 0.15 ms per item. From 50 items up, the batch was 4.2 to 7.0 times faster. At 10 items the gain is not settled: the *t* interval of the ratio includes 1, although the bootstrap interval, [1.39, 2.38], does not. With one item, no difference was found. At 200 items both ways moved almost the same number of bytes, 111 171 item by item and 111 385 batched, so the saving came from fewer calls, not from less data.

## Copies of the Busiest Service

FIGURE: docs/thesis/nckh/paper-microservice/fig/fig3-replicas.png | 3.5 | Fig. 3. Match list served by one, two, or four copies of matchmaking with one account process (base) or two (acct2): (a) throughput and (b) failed requests.

% nguồn: E4/base/n=1,2,4;vus=50,100,200;m=22;accounts=1/throughput_rps, S(n) [CIb], err_pct
% nguồn: E4/base/n=4;vus=50;m=22;accounts=1/status_500_n, status_200_n (tổng 5 run; g1-verdict H4)
In Fig. 3, small marks are single runs and large marks the mean with its 95% *t* CI, cut at zero; acct2 was run only with two and four copies. With one account process, extra copies of matchmaking added no throughput. One copy served 39.4 ± 0.8 requests/s at 50 VUs and 36.1 ± 1.6 at 100; at 200 it served 24.5 ± 8.3 and already failed 10.7 ± 10.7% of requests. *S*(2) was 0.92 [0.85, 0.97], 0.71 [0.67, 0.76], and 0.97 [0.72, 1.37] at 50, 100, and 200 VUs. With four copies, throughput fell to 7.1 ± 1.2, 8.9 ± 1.4, and 11.6 ± 1.7 requests/s; *S*(4) was 0.18, 0.25, and 0.48; and 88.2 ± 2.5%, 84.7 ± 3.1%, and 77.4 ± 7.1% of requests failed. Nearly all failures were HTTP 500 responses from matchmaking: with four copies at 50 VUs, the five runs together returned 8 064 of them against 1 070 successes.

% nguồn: g1-verdict H5 ; E4/base/n=4;vus=50;m=22;accounts=1/logerr_ECONNREFUSED_n.matchmaking*, logerr_ETIMEDOUT_n.matchmaking* (tổng 5 run)
% nguồn: stack trace trong out/load-v2/logs/matchmaking-*.log (lỗi đến từ client gọi account)
% nguồn: E4/base/n=1,4;vus=50;m=22;accounts=1/cpu_mean_pct.account
With 22 matches, each match list request makes *c* = 23 internal calls by (4), 22 of them to account, which ran as one process. With four copies at 50 VUs, the log of each copy over the five runs held 4 334 to 4 838 ECONNREFUSED lines and 30 to 300 ETIMEDOUT lines, mainly from the account client, and matchmaking turned these failed calls into HTTP 500 responses. Meanwhile the CPU share of account fell from 21.1% with one copy of matchmaking to 11.0% with four (Table III): account did less work as more of its calls failed, which does not fit a process limited by computation.

% nguồn: E4/{base,acct2}/n=*;vus=50;m=22;accounts=*/cpu_mean_pct.account, cpu_mean_pct.account2, cpu_mean_pct.matchmaking* (tổng theo run), cpu_total_pct
TABLE: TABLE III | CPU USE AT 50 VUS (% OF WHOLE MACHINE, MEAN OF FIVE RUNS) | 25,25,25,25
| Copies (mm / acc) | Account | Matchmaking, all copies | Whole machine |
|---|---|---|---|
| 1 / 1 | 21.1 | 14.7 | 83.3 |
| 2 / 1 | 20.2 | 16.4 | 85.2 |
| 4 / 1 | 11.0 | 36.1 | 92.9 |
| 2 / 2 | 12.1 + 12.3 | 18.8 | 94.4 |
| 4 / 2 | 12.5 + 12.4 | 19.6 | 96.5 |

% nguồn: E4/{base,acct2}/n=*;vus=50;m=22/cpu_mean_pct.postgres (7,9–13,6), cpu_mean_pct.loadgen (≤ 0,6: g1-verdict mục 5)
% nguồn: E4/base/n=1,4;vus=100,200;m=22;accounts=1/cpu_mean_pct.account
In Table III, mm is the number of matchmaking copies and acc the number of account processes; with two account processes, the share of each is shown. In these conditions PostgreSQL used 7.9 to 13.6% and the load generator at most 0.6%. At 100 and 200 VUs, account fell in the same way, from 19.9% to 11.3% and from 15.6% to 11.6%.

% nguồn: E4/base và E4/acct2/n=4;vus=50,100,200;m=22/throughput_rps, err_pct ; g1-verdict H5 (≈ 5,8 lần)
% nguồn: E4/{base,acct2}/n=4;vus=50/cpu_total_pct ; logerr_ECONNREFUSED_n.matchmaking* của acct2
% nguồn: E4/acct2/n=2,4;vus=50,100,200;m=22;accounts=2/S(n), cpu_total_pct
% nguồn: E4/{base,acct2}/*/ram_mean_mb.* (tổng theo run, TB 5 run; g1-verdict mục 2, dòng bộ nhớ) ; E0/base/host=laptop/total_mem_gb
The acct2 setting tests this reading by changing only the account side. With four copies at 50 VUs, a second account process raised throughput from 7.1 ± 1.2 to 41.3 ± 2.0 requests/s, about 5.8 times, cut failures from 88.2% to 0.4%, and cut ECONNREFUSED lines to 18 to 54 per copy. Total CPU use was similar, 92.9% and 96.5%, so machine load alone does not explain the collapse. At 100 and 200 VUs, four copies also rose, from 8.9 to 33.7 ± 5.7 and from 11.6 to 27.0 ± 2.9 requests/s, but 16.1 ± 14.3% and 30.4 ± 10.9% of requests still failed. Matchmaking still did not scale: *S*(*n*) in acct2 stayed between 0.93 and 1.18, with the machine 83.7 to 96.5% busy. Memory was not the constraint: the measured processes together used 1.2 to 2.1 GB of the 7.9 GB, and no single process exceeded 0.53 GB, although the memory of the Docker virtual machine was not counted.

## One Service Stopped

% nguồn: E5/base/phase=down;killed={account,venue,finance,matchmaking,community}/groups_ok_n, status_500_n.matchmaking, status_502_n.*, restart_s ; g1-verdict H7 và mục 2 dòng V-D
Stopping one service never took the whole system down, and all five runs gave the same outcome. Requests to the stopped service got HTTP 502 from the gateway. With finance, matchmaking, or community stopped, the other four groups kept working. With account or venue-booking stopped, the match list also failed with HTTP 500, because it calls both synchronously and has no fallback, so 3 of 5 groups worked; on average, 3.6 of 5 did. The first successful request came 1.2 to 2.0 s after a restart, the start-up time of a Node.js process on the laptop, not a cloud redeployment.

## Evaluation

% nguồn: E1/base/target=health,list;upstream=ip/p50_ms (Δgw 1,7 ms: g1-verdict H1)
% nguồn: E2/base/target=health;route=gateway;rps=200,300/err_pct, cpu_mean_pct.gateway (g1-verdict H2, H2a)
% nguồn: E3/base/N=50,100,200;mode=*/p50_ms, bytes_per_fetch (g1-verdict H3)
% nguồn: E4/base, E4/acct2 (g1-verdict H4, H5, H6) ; E5/base (g1-verdict H7)
The research question asked how synchronous calls limit the COURTIN back end. A single hop was cheap, about 1.7 ms. The limits came from two call patterns. First, the gateway opened a new connection for every request; under steady load it failed from 200 requests/s while using 4.0% of the CPU, so, like the aggregating gateway in [9], it was not a computational bottleneck. Second, the match list called account once per listed match; batching such calls removed calls, not data, and was up to 7.0 times faster. With four copies and one account process, the per-match calls were refused or timed out, and extra copies became extra failures, in line with the dependency studies [3], [4]; a second account process removed the collapse at the same machine load. Relieving account still did not make matchmaking scale on this machine, and this study cannot tell whether the shared machine or another part of the path set that ceiling.

# CONCLUSION

## Meaning of the Results

For a team of the size behind COURTIN, the results mean that splitting a back end into services does not by itself make a busy part scalable. The cost of a call path was set less by computation than by how the calls were made: a proxy that closed every connection, and a list that called another service once per item. The method used here starts the real services, varies one call path at a time, and records error codes and per-process CPU use in every run. It found both problems without changing the code, and other small teams can repeat it before relying on scaling a single service.

## Limitations and Future Work

% nguồn: g1-verdict mục 4 (threat 1–7) ; E4/*/cpu_total_pct (70,2–96,5) ; g1-verdict H6 (25–30 điểm %)
% nguồn: E0/base/host=laptop/ephemeral_port_count, tcp_timed_wait_delay_s
% nguồn: g1-verdict mục 3 (fallback chỉ cho account) ; c = 1 + m ở (4) ; services/matchmaking-service/src/clients/account.ts (đã có lời gọi gộp)
Seven limitations bound these conclusions. (1) The machine was 70 to 96% busy in R, so the acct2 ceiling near the one-copy level may come from the machine; only the comparison of base and acct2 under the same load is claimed. (2) About 25 to 30 points of CPU use were not attributed to any process. (3) The Docker virtual machine could not be pinned; its containers were only capped. (4) The load generator and the gateway shared one range of dynamic ports, and the threshold in G depends on Windows defaults (16 384 ports, 120 s) that differ on Linux. (5) In acct2, matchmaking copy *i* always called account process *i* mod 2, and the second process also consumed RabbitMQ events. (6) G used open-loop and R closed-loop load, so their rates are not compared. (7) The data were seeded, one laptop ran everything with five runs per condition, and no monolithic version was built. Three changes follow from the results but remain untested: a keep-alive agent in the gateway proxy; the batched account lookup that the account client already has, which would cut *c* from 23 to 2; and a fallback that lists matches without organizer names when account does not answer. Future work is to apply them and to repeat G, R, and F with the load generator and the services on separate machines.

# ACKNOWLEDGMENT

Claude (Anthropic) was used to help write the test scripts and draft the text. The authors ran every experiment, checked every number against the raw records, and take full responsibility for the content.

# REFERENCES

[1] N. Dragoni *et al.*, "Microservices: Yesterday, today, and tomorrow," in *Present and Ulterior Software Engineering*, M. Mazzara and B. Meyer, Eds. Cham, Switzerland: Springer, 2017, pp. 195–216, doi: 10.1007/978-3-319-67425-4_12.
[2] G. Blinowski, A. Ojdowska, and A. Przybyłek, "Monolithic vs. microservice architecture: A performance and scalability evaluation," *IEEE Access*, vol. 10, pp. 20357–20374, 2022, doi: 10.1109/ACCESS.2022.3152803.
[3] Y. Gan *et al.*, "An open-source benchmark suite for microservices and their hardware-software implications for cloud & edge systems," in *Proc. 24th Int. Conf. Archit. Support Program. Lang. Oper. Syst. (ASPLOS)*, Providence, RI, USA, 2019, pp. 3–18, doi: 10.1145/3297858.3304013.
[4] S. Luo *et al.*, "Characterizing microservice dependency and performance: Alibaba trace analysis," in *Proc. ACM Symp. Cloud Comput. (SoCC)*, Seattle, WA, USA, 2021, pp. 412–426, doi: 10.1145/3472883.3487003.
[5] D. Huye, Y. Shkuro, and R. R. Sambasivan, "Lifting the veil on Meta's microservice architecture: Analyses of topology and request workflows," in *Proc. USENIX Annu. Tech. Conf. (USENIX ATC)*, Boston, MA, USA, 2023, pp. 419–432. [Online]. Available: https://www.usenix.org/conference/atc23/presentation/huye
[6] X. Zhu *et al.*, "Dissecting overheads of service mesh sidecars," in *Proc. ACM Symp. Cloud Comput. (SoCC)*, Santa Cruz, CA, USA, 2023, pp. 142–157, doi: 10.1145/3620678.3624652.
[7] D. Taibi, V. Lenarduzzi, and C. Pahl, "Microservices anti-patterns: A taxonomy," in *Microservices: Science and Engineering*, A. Bucchiarone *et al.*, Eds. Cham, Switzerland: Springer, 2020, pp. 111–128, doi: 10.1007/978-3-030-31646-4_5.
[8] A. Turcotte, M. W. Aldrich, and F. Tip, "reformulator: Automated refactoring of the N+1 problem in database-backed applications," in *Proc. 37th IEEE/ACM Int. Conf. Automated Softw. Eng. (ASE)*, Rochester, MI, USA, 2022, pp. 1–12, doi: 10.1145/3551349.3556911.
[9] W. Meijer, C. Trubiani, and A. Aleti, "Experimental evaluation of architectural software performance design patterns in microservices," *J. Syst. Softw.*, vol. 218, Art. no. 112183, Dec. 2024, doi: 10.1016/j.jss.2024.112183.
[10] C. M. Aderaldo, T. M. Costa, D. M. Vasconcelos, N. C. Mendonça, J. Cámara, and D. Garlan, "A declarative approach and benchmark tool for controlled evaluation of microservice resiliency patterns," *Softw.: Pract. Exper.*, vol. 55, no. 1, pp. 170–192, Jan. 2025, doi: 10.1002/spe.3368.
[11] A. V. Papadopoulos *et al.*, "Methodological principles for reproducible performance evaluation in cloud computing," *IEEE Trans. Softw. Eng.*, vol. 47, no. 8, pp. 1528–1543, Aug. 2021, doi: 10.1109/TSE.2019.2927908.
[12] B. Schroeder, A. Wierman, and M. Harchol-Balter, "Open versus closed: A cautionary tale," in *Proc. 3rd USENIX Symp. Netw. Syst. Des. Implement. (NSDI)*, San Jose, CA, USA, 2006, pp. 239–252. [Online]. Available: https://www.usenix.org/conference/nsdi-06/open-versus-closed-cautionary-tale
[13] G. Tene, *wrk2: A constant throughput, correct latency recording variant of wrk* (commit 44a94c1, 2019). [Online]. Available: https://github.com/giltene/wrk2. Accessed: Dec. 2, 2026.
[14] R. Fielding, M. Nottingham, and J. Reschke, Eds., "HTTP/1.1," Internet Eng. Task Force, RFC 9112, Jun. 2022, doi: 10.17487/RFC9112.
[15] W. Eddy, Ed., "Transmission Control Protocol (TCP)," Internet Eng. Task Force, RFC 9293, Aug. 2022, doi: 10.17487/RFC9293.
