# Response to Reviewers — Round 1

**Paper:** Measuring the Cost of Synchronous Calls in a Small Microservice Back End for a Badminton Platform (submitted as "A Microservices-Based Architecture for Enhancing Performance and
Scalability in Badminton Management Platforms")

**Venue:** SSRC

Comment codes (A1–A12, B1–B5) follow `reviews.md`. Section, table, and figure numbers refer to the revised
paper: I Introduction; II Related Work; III Methodology (III-A System Under Test, III-B Measures); IV
Experiments (IV-A Environment, IV-B Data Collection and Structure, IV-C Experimental Design, including the
statistics); V Results (V-A Gateway Hop, V-B Batched Calls, V-C Copies of the Busiest Service, V-D One Service
Stopped, V-E Evaluation); VI Conclusion (VI-A Meaning of the Results, VI-B Limitations and Future Work).

## 1. Summary of the revision

The authors thank both reviewers for their careful and constructive reports. The main changes are:

1. **A new measurement round.** All four experiments were repeated on the same laptop with five runs per
   condition, each run starting from freshly started services, on COURTIN commit `3db1d8a`. Service
   processes were pinned to processor threads 0–5 and the load generator to threads 6–7, the containers
   were capped (PostgreSQL 2 CPUs, Redis and RabbitMQ 0.5 each), and the High performance power plan was
   used (Table I). Per-process processor use was logged in every run. The seed defect was fixed, so all
   22 open matches were created and listed.
2. **A new causal test for the scalability result.** Instead of implementing the proposed remedies, a
   second setting (acct2) repeats the replica experiment with two account processes (IV-C, V-C, Fig. 3).
   This tests directly whether account is the bottleneck.
3. **New statistics.** The unit of analysis is now the run. Results are means over five runs with SD and
   95% *t* confidence intervals, checked with a bootstrap over runs; the per-request Mann–Whitney tests were
   removed (IV-C).
4. **Weaker claims where the data are weaker.** The keep-alive remedy is stated as unverified; inferred causes are worded as "consistent with"; conclusions are scoped to COURTIN and the test machine; the
   one-item batch result and the per-request *p*-values were dropped; the acct2 ceiling is not attributed
   to either the design or the machine; a Limitations subsection with seven items was added (VI-B).
5. **References within the 15-item limit.** Six peer-reviewed or reviewer-named sources were added (A6, A7,
   B5), and the Mann–Whitney reference and three non-peer-reviewed preprints (an e-commerce comparison, a
   second Alibaba trace analysis, and a review of recovery patterns) were removed, leaving 15 references.
6. **A five-page short paper.** To meet the page limit for short papers, the sections now follow the
   structure Methodology, Experiments, Results, and Conclusion; the data and the experimental design are
   described in more detail (IV-B, IV-C); the tables on the gateway hop and on the stopped service became
   text; the CPU table keeps four columns at 50 VUs; and figures carry less text, with their explanation
   written below them.

The revised paper uses only numbers from the new round. Numbers from the first round are mentioned below
only to explain why they differ (Section 3).

## 2. Point-by-point responses

### Reviewer A

| Code | Comment (short) | Response | Changed in |
|---|---|---|---|
| A1 | All components on one 4-core laptop; CPU contention may explain the drop in R; report per-process CPU | Agreed; this was the most important concern. Per-process CPU was logged for every R condition; Table III reports it at 50 VUs, and the text gives account's share at 100 and 200 VUs. Two results address the concern. (i) With four copies at 50 VUs, total processor use was similar in base and acct2 (92.9% vs 96.5%), yet a second account process raised throughput from 7.1 to 41.3 requests/s and cut failures from 88.2% to 0.4%. In base, account's own share fell from 21.1% to 11.0% as matchmaking went from one copy to four and failures grew. Machine load alone therefore does not explain the collapse. (ii) Machine contention is **not** ruled out as the cause of the remaining ceiling: in acct2, *S*(*n*) stayed at 0.93–1.18 with the machine 83.7–96.5% busy, and 25–30 points of processor use could not be attributed to any process. The paper says so explicitly and claims only the base–acct2 comparison, not an absolute ceiling. | Table III (new); V-C; V-E; VI-B limitations (1)–(3) |
| A2 | Mann–Whitney on up to 3 000 requests per run treats requests as independent | Agreed. The unit of analysis is now the run (five per condition). Intervals are 95% *t* intervals (df = 4), checked against a bootstrap that resamples whole runs; Δgw and the batch ratio are paired within runs; *S*(*n*) uses the bootstrap interval. No per-request test remains. This changed one conclusion: at *N* = 10 the batch gain is reported as not settled, and the earlier "batch slower at one item" result was dropped. | IV-C; V-A; Table II; V-B |
| A3 | Remedies not implemented and re-measured; causal hypotheses unverified | Agreed that this is the strongest missing experiment. Within the time available for this revision, the authors chose not to implement the three changes. For the scalability hypothesis, the acct2 setting was used instead: it changes only the account side and removed the collapse at 50 VUs (A1). For the gateway hypothesis no intervention was run; the evidence remains the error codes, the port settings, and the earlier connection probe, and the keep-alive remedy is explicitly called unverified. All three changes are listed as future work. | V-A (last sentence); V-C; VI-B |
| A4 | Title does not match the content; no new architecture is proposed and scalability did not improve | Agreed. The title now describes a measurement study and no longer promises an architecture or an improvement: **"Measuring the Cost of Synchronous Calls in a Small Microservice Back End for a Badminton Platform."** The running header was changed to match ("Cost of Synchronous Calls in a Small Microservice Back End"). | Title; running header |
| A5 | Figs. 2 and 3 should show error bars or individual runs | Done. Both figures show each of the five runs, the mean, and the 95% *t* interval. Fig. 2 now covers four rates (100–400 requests/s), and failures by type are given in the text below it. Fig. 3 shows base and acct2 on the same axes. | Figs. 2, 3; V-A |
| A6 | Cite work on N+1, chatty APIs, API composition, BFF, DataLoader | Partly done. Added Turcotte *et al.* on automated refactoring of the N+1 problem [8] and Meijer *et al.* on performance design patterns in microservices, including gateway aggregation [9]. No peer-reviewed performance study of BFF or DataLoader, or a direct measurement of HTTP-level N+1 calls between services, could be verified, so none is cited. | II; V-E |
| A7 | Cite open-loop load and coordinated omission work (e.g., wrk2) | Done. Added Schroeder *et al.* on open versus closed load models [12] and wrk2 [13]. IV-C now states that the script times latency from the actual send and, unlike wrk2, does not correct for requests sent late. | IV-C; VI-B limitation (6) |
| A8 | (1) Apply the three changes and repeat G and R | Not done in this revision, for the reason given under A3; replaced for R by the acct2 experiment. The paper no longer presents the changes as validated: VI-B lists them as untested, and the fallback is proposed only for account, since the list filters depend on venue-booking. | V-C; VI-B |
| A9 | (2) Report CPU and memory of each process in R | CPU: done. Table III gives account, all matchmaking copies, and the whole machine at 50 VUs; the text below it gives PostgreSQL and the load generator, and account at 100 and 200 VUs. Other services and containers were measured and are included in the totals discussed in VI-B. Memory: done in text. On average, the measured processes together used 1.2 to 2.1 GB of the 7.9 GB, and no single process exceeded 0.53 GB, so memory pressure does not explain the collapse; the memory of the Docker virtual machine itself was not counted. | Table III; V-C |
| A10 | (3) Load generator on a second machine, or at least CPU limits per container | Partly done. The load generator was pinned to separate threads and the containers were capped; the Docker virtual machine itself could not be pinned. A second machine was not available. The load generator used at most 0.6% of the processor in R and at most 4.6% in G. Future work now places the load generator and the services on separate machines, since a second machine for the load generator alone would remove the shared port range in G but not the contention in R. | IV-A; Table I; VI-B limitations (3), (4) |
| A11 | (4) Report error codes at 300 req/s and Windows ephemeral port settings | Done. At 300 requests/s the five runs logged 51 310 EADDRINUSE errors at the load generator and 3 052 HTTP 502 responses from the gateway (625 and 67 at 200 requests/s). The machine has 16 384 dynamic ports (49152–65535) and the Windows default TIME-WAIT of 120 s. Because the load generator shares the port range, the paper states that the absolute threshold is specific to this setup. | Table I; V-A; VI-B limitation (4) |
| A12 | (5) Fix the seed defect (17 matches stuck at zero court price) or state its effect | Fixed. All 22 matches were created through the real API, none was skipped or left stuck, and the public list returned all 22. The sentence about the 17 stuck matches was removed. | IV-B |

### Reviewer B

| Code | Comment (short) | Response | Changed in |
|---|---|---|---|
| B1 | Load generator on the same machine and few repetitions limit generality; use a separate machine, more runs, report variability | Runs per condition were raised to five (from one to three), and variability is now reported as SD and 95% intervals in Table II and in the text, and as per-run points in Figs. 2 and 3 (Table III gives means of five runs). The load generator was isolated by pinning but not moved to another machine (see A10); this is stated as a limitation and as future work. Two conclusions changed with the new data and are reported as such: failures under steady load now begin at 200 requests/s, and the batch gain at *N* = 10 is not settled. | IV-A, IV-C; V-A to V-D; Tables II, III; Figs. 2, 3; VI-B |
| B2 | Fan-out, batching, and dependency bottlenecks are known phenomena | Agreed. The Introduction now states that these effects are known from large systems and frames the contribution as evidence from a small production code base: causes traced to specific settings and call patterns, a diagnostic test (acct2) of the dependency, and a measurement method that small teams can repeat. Related work now also covers fan-out at Meta [5], proxy overhead [6], N+1 [8], and gateway aggregation [9], and V-E relates the findings to them. | I; II; V-E |
| B3 | Same-machine load, only 2–3 runs, and limited service-stop data | Each condition now runs five times; in F every service was stopped once per run in a shuffled order, and all five runs gave identical outcomes (3.6 of 5 groups on average). The same-machine limitation is discussed in VI-B. | IV-C; V-D; VI-B |
| B4 | Presentation clear; tables and figures support the conclusions | Thank you. The four experiments were kept. To meet the five-page limit, the two small tables on the gateway hop and the stopped service became text, and a per-process CPU table at 50 VUs was added (Table III). | III–VI; Tables I–III |
| B5 | Compare with recent work on gateway connection pooling and fan-out | Partly done. Added recent work on fan-out [5] and on the overhead of proxies between services [6], and on gateway aggregation [9]. No peer-reviewed recent study of connection pooling or keep-alive in API gateways could be verified; the connection analysis therefore still rests on the proxy library code and the HTTP and TCP specifications [14], [15]. | II; V-A |

## 3. Numbers from the first round

The first round (13 November 2026) used one to three runs per condition (two for the steady-load gateway
test, one for B and F) and no processor pinning, power plan setting, or container caps. The two rounds
therefore cannot be pooled, and the revised paper uses only the new round. The gateway, account, and
venue-booking code did not change between the two commits; matchmaking changed only in its chatbot code,
not in the match list. The earlier connection probe (20 requests through the gateway used 20 connections,
each answer carrying "Connection: close") therefore still applies and is cited as such in V-A.

| Quantity | First round | Revised paper | Explanation |
|---|---|---|---|
| Gateway delay at low load | about 2 ms | 1.7 ms [1.63, 1.84] | Same effect; the first round also used name-based addressing, which was not repeated |
| Failures at 300 req/s | 21% (2 runs) | 24% [20.85, 27.47] (5 runs) | Intervals overlap. At 200 req/s the first round saw no failures and the new round 0.46%, with an interval that includes zero |
| Batch speed-up at *N* = 200 | 7.9 times (1 run) | 7.0 times [6.81, 7.24] | The first value came from a single run without an interval |
| Batch at *N* = 1 | "slightly slower", *p* = 0.0004 | no difference, ratio 1.03 [0.89, 1.18] | The *p*-value came from treating requests as independent (A2) |
| Match list throughput | below 31 requests/s for every copy count (one copy: 27.0 at 50 VUs) | one copy: 39.4 at 50 VUs, 36.1 at 100 | Absolute throughput differs with the new environment; in both rounds extra copies added none |
| Failures with four copies | up to 90% | 77–88% | Same pattern with more runs |
| Stuck seed matches | 17 | 0 | Seed defect fixed (A12) |

## 4. Open items

- The three remedies and separate machines for the load generator and the services are future work (A3, A8, A10).
