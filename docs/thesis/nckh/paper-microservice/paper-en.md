% Nguồn bài báo NCKH 3 (IEEE, short paper ≤ 5 trang). Dựng Word: node ai-notes/nckh-microservice/paper/build-paper.mjs
% Cú pháp riêng: *chữ* = in nghiêng; X_{ok} = chỉ số dưới. "% " là ghi chú, không in.
% Một RQ: lời gọi đồng bộ (qua gateway và giữa các service) giới hạn hiệu năng và khả năng mở rộng ra sao.
% Giọng văn (PO chốt 14/11/2026): KHÔNG dùng đại từ nhân xưng (we, I, you, our, us, he, she).
% Chủ ngữ là "This study", thành phần hệ thống, hoặc câu bị động; vẫn là báo cáo kỹ thuật thực tế, nói thẳng kết quả âm.
% Mọi con số lấy từ ai-notes/nckh-microservice/out/load/*.jsonl và summary.json (analyze.mjs).
% Tài liệu tham khảo đã kiểm ngày 14/11/2026 qua OpenAlex, Crossref, arXiv, RFC Editor.

TITLE: A Microservices-Based Architecture for Enhancing Performance and Scalability in Badminton Management Platforms

AUTHORS: Tuan Anh Nguyen, Chi Tien Tran, and Nam Huynh

ABSTRACT: COURTIN, a badminton court booking and matchmaking platform, was built as five services behind a gateway so that busy parts could be scaled on their own. This study measures what the network calls between those parts cost. The research question is: how do synchronous calls, through the gateway and between services, limit the performance and the horizontal scalability of the COURTIN back end? The production code was run on one laptop with seeded data, and four things were measured: the delay added by the gateway, item-by-item against batched calls between two services, one, two, and four copies of the matchmaking service, and what kept working with one service stopped. At low load, the gateway added about 2 milliseconds per request. It also opened a new connection for every request, and at a steady 300 requests per second it failed 21 percent of requests while using under 5 percent of the processor. Fetching 200 records in one batched call was 7.9 times faster than fetching them one by one. Extra copies of matchmaking did not help: throughput stayed below 31 requests per second, and with four copies up to 90 percent of requests failed, because the match list called the account service once per listed match and the single account process could not keep up. With one service stopped, three or four of the five groups of functions kept working. Scaling one service paid off only as far as the services it calls synchronously could keep up.

IMPACT: Small teams often choose microservices so that one busy part can be scaled alone. On COURTIN, this did not work out of the box. One list endpoint that called another service once per item held four copies of itself to about 10 requests per second or less, and a gateway left on default proxy settings failed under steady load with an almost idle processor. Neither problem comes from microservices as such. Both came from a setting and a call pattern, and both were found with open-loop load tests and simple counts of connections and internal calls. This study describes those checks so that other teams can run them before relying on scaling a single service.

KEYWORDS: Microservices, performance evaluation, scalability, service dependency, synchronous communication

# INTRODUCTION

COURTIN is a platform for badminton players in Vietnam. Players book courts, find opponents, and pay match fees on it. The back end is split into five services behind one gateway: account, venue-booking, finance, matchmaking, and community. The split was chosen so that each part could be deployed and scaled separately [1].

The catch is that every split turns a function call into a network call. Published comparisons do not agree on how much that costs. Blinowski *et al.* built four versions of one application and found the monolith faster on a single machine [2], whereas a 2026 e-commerce study found the microservice version faster at 100 virtual users [3]. Both compared whole systems. COURTIN needed a narrower answer: which calls inside the running system cost the most, and whether those calls block scaling.

This study therefore has one research question: how do synchronous calls, through the gateway and between services, limit the performance and the horizontal scalability of the COURTIN back end?

The study makes three contributions. First, a small test setup that starts the real services, sends load, and measures each call path on its own. Second, results from four experiments: the gateway hop, batched against item-by-item calls, extra copies of the busiest service, and one service stopped. Third, the causes of the failures observed, traced in logs and library code, together with the changes they point to. Section II covers related work, Section III the system and measures, Section IV the test design, Section V the results, and Section VI the discussion and conclusion.

# RELATED WORK

Gan *et al.* built DeathStarBench, a set of microservice applications, and found that network processing and waiting on other services take a large part of each request [4]. Traces from Alibaba show that one user request fans out into a tree of service calls and that a few hot services appear in many of those trees [5], [6]. Those results come from large clusters. This study checks whether the same effects appear in a small system on one machine.

Taibi *et al.* collected microservice anti-patterns from interviews with practitioners, and many of them concern how services depend on and call each other [7]. Timeouts, retries, and circuit breakers are the common fixes. Aderaldo *et al.* tested retry and circuit breaker patterns under controlled failure rates: the patterns took load off the failing service but slowed the application as failures grew [8]. Mohammad reviewed recovery strategies of this kind [9]. COURTIN uses none of them yet, so the numbers here show what a plain synchronous design does.

# SYSTEM AND METHOD

## The COURTIN Back End

Every service is an Express application written in TypeScript. Each runs as its own Node.js process and owns one PostgreSQL schema. Redis holds locks and sessions, and RabbitMQ carries events that do not need an answer within the same request. The web client sends every request to the application programming interface (API) gateway, which picks a service by the path prefix and forwards the request. The gateway does nothing more; each service checks the access token itself.

FIGURE: docs/thesis/nckh/paper-microservice/fig/fig1-architecture.png | 3.5 | Fig. 1. Call paths measured in this study. G: gateway hop. B: batched against item-by-item calls. R: copies of matchmaking.

Fig. 1 shows the path tested most: the public match list (GET /matches), served by matchmaking. For one request, matchmaking reads its own tables, makes one batched call to venue-booking for the court and time of every listed match, and then calls account once per match to get the organizer's profile. Finance and community are not on this path. They appear only in the test where one service is stopped.

## Measures

For a run of length *T*, throughput is

EQUATION: X = N_{ok} / T | 1

where *N*_{ok} is the number of responses with a Hypertext Transfer Protocol (HTTP) status below 400. The median (p50) and 95th percentile (p95) latency and the share of failed requests are also reported. The cost of the gateway hop is

EQUATION: Δ_{gw} = p50_{gateway} − p50_{direct} | 2

that is, the difference between the same request sent through the gateway and sent straight to matchmaking, paired by run. With *n* copies of matchmaking, speedup and efficiency are

EQUATION: S(n) = X(n) / X(1),  E(n) = S(n) / n | 3

so *E*(*n*) = 1 means each extra copy adds a full copy's throughput. A match list with *m* matches makes

EQUATION: c = 1 + m | 4

internal calls: one batched call to venue-booking and *m* calls to account.

# EXPERIMENTAL DATA AND DESIGN

## Environment and Data

All runs used one laptop (Table I). The services ran from the compiled build in production mode, and the load generator ran on the same machine. The load generator is a purpose-built Node.js script, because the test had to start, stop, and copy services and log each process's processor and memory use in the same run.

TABLE: TABLE I | TEST ENVIRONMENT AND DATA | 24,76
| Item | Setting |
|---|---|
| Machine | Intel Core i7-6820HQ, 4 cores and 8 threads, 7.9 GB memory, Windows 10 |
| Software | Node.js 22.18, PostgreSQL 16.15, Redis 7, RabbitMQ 3.13 in Docker |
| Code | COURTIN commit f3cbbb1, compiled, production mode |
| Data | 22 open matches, 270 bookings, 82 tables in 5 schemas |
| Load | Purpose-built Node.js script on the same machine |

The 22 open matches were created through the real API, the same way a player creates one: hold a court, create the match, and pay the deposit from a wallet. Seventeen more matches got stuck because their test courts cost 0 and the finance service rejected that price. Four of the 270 bookings failed a response check and were left out of the batch test.

## Experiments

The design follows the advice of Papadopoulos *et al.* [10]: repeat every condition, keep the warm-up out of the numbers, shuffle the order of conditions with a fixed seed, and keep every raw record.

- G, gateway hop. An open-loop generator sends requests at a fixed rate no matter how fast the answers come. The test sent 100 requests/s to a health check that does not touch the database and 20 requests/s to the match list. Each condition ran for 30 s after a 5-s warm-up, three times, both through the gateway and straight to matchmaking, with the gateway reaching services by name and by Internet Protocol (IP) address. To find where the gateway breaks, health checks were then sent through it at a steady 100, 150, 200, and 300 requests/s for 150 s each, twice, with a pause before every step until the connections closed by the previous step had cleared.
- B, batched against item-by-item calls. *N* booking contexts were fetched from venue-booking with one batched request or with *N* parallel single requests, for *N* = 1, 10, 50, 100, and 200. Each case ran 200 times after 20 warm-up fetches.
- R, copies of matchmaking. Matchmaking ran as 1, 2, and 4 copies, and match list requests were sent to the copies in turn. Every other service ran as one copy. The load came from 50, 100, and 200 virtual users, each sending its next request as soon as the last one returned, for 30 s after a 5-s warm-up, three times.
- F, one service stopped. Each service was stopped in turn, 20 requests were sent through the gateway to one typical endpoint of each of the five services, and the service was then started again.

The first version of G used closed-loop virtual users. It pushed far more new connections through the gateway than the machine could release in time, so most requests failed for reasons unrelated to the hop itself. Those runs were discarded and kept only as evidence for Section V-A.

## Statistics

Results are means over repeated runs. *Δ*_{gw} comes with a 95% confidence interval (CI) from the *t* distribution over the paired runs. Latency samples are compared with the Mann–Whitney *U* test [11], using up to 3000 sampled requests per run.

# RESULTS

## The Gateway Hop

TABLE: TABLE II | MEDIAN LATENCY DIRECT AND THROUGH THE GATEWAY (MS) | 34,18,18,30
| Request (gateway reaches services by) | Direct | Gateway | Δ_{gw} [95% CI] |
|---|---|---|---|
| Health check (name) | 1.17 | 3.26 | 2.09 [1.77, 2.41] |
| Health check (IP address) | 1.18 | 2.94 | 1.76 [1.42, 2.11] |
| Match list (name) | 42.09 | 48.93 | 6.84 [−14.4, 28.1] |
| Match list (IP address) | 41.89 | 43.89 | 2.01 [0.87, 3.14] |

At low load, the gateway added about 2 ms to the median request, and no request failed (Table II). The match list takes about 42 ms, so the hop adds about 5% there. The wide interval in the third row comes from one disturbed run. Reaching services by name instead of by IP address cost about 0.3 ms more, but the intervals overlap.

FIGURE: docs/thesis/nckh/paper-microservice/fig/fig2-gateway-breakpoint.png | 3.5 | Fig. 2. Health checks sent through the gateway at a steady rate for 150 s, two runs per rate. (a) p95 latency. (b) Failed requests.

Steady load told a different story (Fig. 2). Up to 200 requests/s every request succeeded, but p95 latency went from 7 ms to 48 ms. At 300 requests/s, 21.0% and 21.1% of requests failed in the two runs, while the gateway used less than 5% of the processor. The limit was not computing power. Twenty requests sent through the gateway on one keep-alive client connection used 20 Transmission Control Protocol (TCP) connections, and every answer carried "Connection: close". The same 20 requests sent straight to matchmaking used one connection. The cause is in the proxy library. When no connection agent is set, the library turns connection reuse off and asks for the connection to be closed after every response. HTTP/1.1 keeps connections open by default [12], so this is a default setting that was never changed, not a protocol limit. Each closed connection waits in the TIME-WAIT state before it is released [13], which took about 120 s on the test machine. At 200 requests/s, about 20 000 such connections had piled up after two minutes, and a separate 35-s check at the same rate found 83% of them on the gateway's port.

## Batched Against Item-by-Item Calls

TABLE: TABLE III | TIME TO FETCH N BOOKING CONTEXTS (MEDIAN, MS) | 16,28,28,28
| N | Item by item | Batched | Ratio |
|---|---|---|---|
| 1 | 8.8 | 9.6 | 0.92 |
| 10 | 21.0 | 11.2 | 1.87 |
| 50 | 90.6 | 19.1 | 4.75 |
| 100 | 187.1 | 26.3 | 7.12 |
| 200 | 326.5 | 41.1 | 7.94 |

Item-by-item fetching grew almost linearly, by about 1.6 ms per item, whereas one batched request grew by about 0.16 ms per item (Table III). From 10 items up, the batch was 1.9 to 7.9 times faster (Mann–Whitney *p* < 10⁻⁶ for every *N* from 10 to 200). With one item, the batch was a little slower (*p* = 0.0004), because the request has to be posted and its JavaScript Object Notation (JSON) body parsed. Both ways moved almost the same number of bytes, so the saving came from fewer calls, not from less data.

## Copies of the Busiest Service

FIGURE: docs/thesis/nckh/paper-microservice/fig/fig3-replicas.png | 3.5 | Fig. 3. Match list served by one, two, or four copies of matchmaking. (a) Successful requests per second. (b) Failed requests.

Adding copies did not add throughput (Fig. 3). One copy served about 27 requests/s at 50 and 100 virtual users. Two copies served about 30 and 21 requests/s, so *S*(2) was 1.12 and 0.80. Four copies served 6 to 10 requests/s, and 78% to 90% of requests failed. At 200 virtual users, one copy was already failing 28% to 53% of requests, so the *S*(2) of 2.5 at that load only reflects that collapse.

The logs explain why. With 22 matches, each match list request makes *c* = 23 internal calls by (4), and 22 of them go to account, which ran as one copy. Each extra copy of matchmaking sent account more calls. The matchmaking logs filled with thousands of calls to account that were refused or timed out, and matchmaking turned them into HTTP 500 responses. The account client in the COURTIN code already has a batched lookup for display names, but the match list does not use it.

## One Service Stopped

TABLE: TABLE IV | API GROUPS STILL WORKING WITH ONE SERVICE STOPPED | 26,22,30,22
| Stopped service | Working groups | Also failing | Restart (s) |
|---|---|---|---|
| Account | 3 of 5 | Match list (500) | 1.0 |
| Venue-booking | 3 of 5 | Match list (500) | 1.0 |
| Finance | 4 of 5 | none | 0.9 |
| Matchmaking | 4 of 5 | none | 1.8 |
| Community | 4 of 5 | none | 1.8 |

Stopping one service never took the whole system down. On average, 3.6 of the 5 groups kept working (Table IV). Requests to the stopped service got 502 from the gateway. The match list also broke when account or venue-booking was down, because it calls both synchronously and has no fallback. The last column is the time from restart to the first successful request. It is the start-up time of a Node.js process on the test laptop, not a cloud redeployment.

# DISCUSSION AND CONCLUSION

Back to the research question. In COURTIN, a single synchronous call was cheap: the gateway hop cost about 2 ms. Two call patterns were expensive. The gateway closed every connection and broke at a steady 300 requests/s while the processor sat almost idle. The match list called account once per match, so copies of matchmaking only sent more calls to one account process, and failures went up instead of throughput. Scaling one service helped only as far as the services it calls synchronously could keep up, which matches what the large call-graph studies report [4], [5]. The same dependency also spread failures: in two of the five stops, the match list broke along with the stopped service.

Three changes follow from these results. The gateway proxy needs a keep-alive agent. The match list should use the batched account lookup, which cuts *c* from 23 to 2 internal calls per request. The match list should also return matches without organizer names when account or venue-booking does not answer.

The test has limits. Everything ran on one Windows laptop with the load generator next to the services, so absolute numbers will differ on the Linux servers used in deployment, where connections stay in TIME-WAIT for a shorter time. Each condition ran only two or three times, and each service was stopped once. The data were seeded, not real traffic. No monolithic version was built for comparison. Next steps are to make the three changes and repeat G and R, run the load generator on a second machine, and test the event path, where the finance service rejected and dropped the creation events of 17 test matches without a retry.

# ACKNOWLEDGMENT

Claude (Anthropic) was used to help write the test scripts and draft the text. The authors ran every experiment, checked every number against the raw records, and take full responsibility for the content.

# REFERENCES

[1] N. Dragoni *et al.*, "Microservices: Yesterday, today, and tomorrow," in *Present and Ulterior Software Engineering*, M. Mazzara and B. Meyer, Eds. Cham, Switzerland: Springer, 2017, pp. 195–216, doi: 10.1007/978-3-319-67425-4_12.
[2] G. Blinowski, A. Ojdowska, and A. Przybyłek, "Monolithic vs. microservice architecture: A performance and scalability evaluation," *IEEE Access*, vol. 10, pp. 20357–20374, 2022, doi: 10.1109/ACCESS.2022.3152803.
[3] S. A. Katole, "An empirical comparison of monolithic and microservices architectures for an e-commerce application," 2026, arXiv:2608.15668.
[4] Y. Gan *et al.*, "An open-source benchmark suite for microservices and their hardware-software implications for cloud & edge systems," in *Proc. 24th Int. Conf. Archit. Support Program. Lang. Oper. Syst. (ASPLOS)*, Providence, RI, USA, 2019, pp. 3–18, doi: 10.1145/3297858.3304013.
[5] S. Luo *et al.*, "Characterizing microservice dependency and performance: Alibaba trace analysis," in *Proc. ACM Symp. Cloud Comput. (SoCC)*, Seattle, WA, USA, 2021, pp. 412–426, doi: 10.1145/3472883.3487003.
[6] G. Winchester, G. Parisis, G. Xu, and L. Berthouze, "Complexity at scale: A quantitative analysis of an Alibaba microservice deployment," 2025, arXiv:2504.13141.
[7] D. Taibi, V. Lenarduzzi, and C. Pahl, "Microservices anti-patterns: A taxonomy," in *Microservices: Science and Engineering*, A. Bucchiarone *et al.*, Eds. Cham, Switzerland: Springer, 2020, pp. 111–128, doi: 10.1007/978-3-030-31646-4_5.
[8] C. M. Aderaldo, T. M. Costa, D. M. Vasconcelos, N. C. Mendonça, J. Cámara, and D. Garlan, "A declarative approach and benchmark tool for controlled evaluation of microservice resiliency patterns," *Softw.: Pract. Exper.*, vol. 55, no. 1, pp. 170–192, Jan. 2025, doi: 10.1002/spe.3368.
[9] M. Mohammad, "Resilient microservices: A systematic review of recovery patterns, strategies, and evaluation frameworks," 2025, arXiv:2512.16959.
[10] A. V. Papadopoulos *et al.*, "Methodological principles for reproducible performance evaluation in cloud computing," *IEEE Trans. Softw. Eng.*, vol. 47, no. 8, pp. 1528–1543, Aug. 2021, doi: 10.1109/TSE.2019.2927908.
[11] H. B. Mann and D. R. Whitney, "On a test of whether one of two random variables is stochastically larger than the other," *Ann. Math. Statist.*, vol. 18, no. 1, pp. 50–60, 1947, doi: 10.1214/aoms/1177730491.
[12] R. Fielding, M. Nottingham, and J. Reschke, Eds., "HTTP/1.1," Internet Eng. Task Force, RFC 9112, Jun. 2022, doi: 10.17487/RFC9112.
[13] W. Eddy, Ed., "Transmission Control Protocol (TCP)," Internet Eng. Task Force, RFC 9293, Aug. 2022, doi: 10.17487/RFC9293.
