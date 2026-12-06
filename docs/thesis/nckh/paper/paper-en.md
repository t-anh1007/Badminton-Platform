% Nguồn bài báo NCKH (IEEE, short paper 5 trang). Dựng file Word: node ai-notes/nckh-paper/build-paper.mjs
% Quy ước: "% " là ghi chú, không in. [NHÓM VIẾT: ...] là chỗ nhóm tự viết (tô vàng). [PENDING: ...] là chỗ chờ dữ liệu.
% Bản sửa theo phản biện vòng 1 (03/12/2026). Số liệu: ai-notes/eval/paper-v2/tong-hop-full.md và các tệp kết quả cùng thư mục.
% Đặt tên tập trong bài: Set A = 59 ảnh chính (ghi chú cũ gọi là tập A/B), Set B = 53 khung giữ riêng (tập C), Set C = 18 trận độc lập (tập D).
% Hình 2 vẽ lại bằng ai-notes/nckh-paper/make-figs.mjs từ res-gemini.json / res-llama.json.

TITLE: Confidence-Tiered Match Result Confirmation from Scoreboard Photos Using Vision-Language Models

AUTHORS: Tuan Anh Nguyen, Chi Tien Tran, and Nam Huynh

ABSTRACT: COURTIN is a badminton platform for amateur players in Vietnam. Players pay a deposit to join a ranked match, and the platform settles it from the result, so a wrong result moves real money. Players upload a photo of the scoreboard, a hosted vision-language model (VLM) reads it, and deterministic platform code decides whether the reading may be confirmed without a person. This study asks one question: does a tier policy built from scoring rules, team-name matching, and image signals choose readings for automatic confirmation more safely than a threshold on the model's own confidence? Two VLMs, Gemini 3.5 Flash-Lite and Llama 4 Scout, each read the same 130 scoreboard images from 39 matches, and every reading was compared with a true score labeled by people. On the main set of 59 images, Gemini read 78.0% of the images fully correctly and Llama 45.8%, yet the confidence of both models carried almost no signal (area under the receiver operating characteristic curve 0.54). A confidence threshold of 0.95 confirmed 53 Gemini readings automatically, 11 of them wrong; the tier policy confirmed 40, 6 of them wrong. Across all 130 images, the tiers cut the wrong automatic confirmations from 18 to 9, and every wrong reading that remained either changed the side that won or led, which the other team has reason to dispute, or left out a set that was still in progress.

IMPACT: Platforms that hold deposits until a match result is agreed need a cheap and safe way to check results. Only 37.8% of the surveyed badminton players would let an artificial intelligence confirm results on its own, and the test supports that caution: the confidence numbers from hosted models did not tell right readings from wrong ones. Treating a scoreboard photo as a draft and letting rule checks, team-name matching, and the other team's objection window do the gating halved the wrong readings on the automatic path. Other amateur sports with visible scoreboards can reuse the same setup.

KEYWORDS: Badminton, confidence calibration, human-in-the-loop, optical character recognition, vision-language models

# INTRODUCTION

Many amateur badminton players in Vietnam now book courts and find opponents online. On COURTIN, the platform examined in this study, a player can turn a court booking into a ranked match. Everyone who joins pays a deposit, and after the match the platform pays the court fee and splits the rest by the result. A wrong result therefore moves real money and changes the players' ratings.

Typed results are easy to dispute, and an administrator cannot review every match. Players already photograph the scoreboard when a match ends, so COURTIN uses that photo as the evidence and lets a hosted vision-language model (VLM) read it. A survey of players shows why this needs care. Of 50 respondents, 37 play badminton, and only 14 of those 37 (37.8%) would trust a system that reads the scoreboard with artificial intelligence and confirms the result when the other team does not object.

The obvious design is to accept a reading when the model says it is confident. That design should not be trusted without a test, so this study answers one research question: on real scoreboard images, does a tier policy built from scoring rules, team-name matching, and image signals choose which VLM readings to confirm automatically more safely than a threshold on the model's own confidence?

The paper makes three contributions. It describes the confirmation pipeline that runs in COURTIN. It tests that pipeline with the production code on 130 labeled images, with both models reading every image and with uncertainty estimated per match. It also traces which errors pass each policy and whether the other team's objection window can catch them. Section II covers related work, Section III the method, Section IV the data and test design, Section V the results, and Section VI the conclusion.

# RELATED WORK

Large multimodal models such as Gemini [1] and Llama 4 [2] read text in images without task-specific training. OCRBench [3] and OCRBench v2 [4] report that these models read clean printed text well but still make mistakes on unusual layouts, fine-grained digits, and layout reasoning. Sports systems have long read scoreboards with a trained detector followed by an optical character recognition (OCR) step [5], and recent benchmark entries still combine classic OCR with a convolutional classifier for score digits [6]. No model is trained here; a hosted VLM only copies the digits and names, and the platform's code decides who won.

Whether a model's stated confidence can be trusted has been studied for language models [7], [8] and for VLMs [9], [10]. The common finding is overconfidence: models often report confidence near the maximum while being wrong much more often than that. Abstention research [11] asks when a model should refuse to answer, and learning-to-defer work routes a case to a human expert when the expected cost of a model error is high, as in fraud review for financial decisions [12]. The tier policy proposed here is a rule-based form of deferral: a claim the policy does not trust is not dropped but sent back to people, and the deferral rule uses signals outside the model rather than its confidence.

# PROPOSED METHOD

## Pipeline in COURTIN

Fig. 1 shows how a result claim moves through the system. After a ranked match, any player in it can submit one to five photos of the scoreboard. The matchmaking service reads them, checks them, assigns a tier, and starts a response window for the other team. The finance service settles the deposits only once the result is final, and no model ever decides the winner or an amount of money.

FIGURE: docs/thesis/nckh/paper/fig/fig1-pipeline-vertical.png | 3.5 | Fig. 1. Confirmation pipeline in COURTIN.

The blue box is the only place where a model runs; it copies digits and names and nothing else. Grey boxes are deterministic platform code, which checks the scores, maps the columns, assigns the tier, and settles the deposits. Orange boxes are people. Green and yellow claims differ only in how long the other team has to answer, while a red claim always goes to an administrator. If the other team objects, the case moves to a separate dispute process that this paper does not test.

## Reading the Photos

Photos are uploaded at full quality to private object storage, because compressing them in the browser would strip the metadata that the checks need. From each photo the service takes the capture time from its exchangeable image file format (EXIF) metadata, a SHA-256 checksum to catch a photo reused from another case, and a 64-bit difference hash (dHash) to flag a near-duplicate. The model gets a copy resized to at most 1600 pixels on the longer side.

Each photo goes through a fallback chain of hosted VLMs: Gemini 3.5 Flash-Lite first, then Llama 4 Scout 17B on Cloudflare Workers AI, then two more free-tier providers. Every call uses temperature 0 and a 12-s timeout, and one upload has a 30-s budget in total. The chain moves to the next model on a rate limit, a server error, a timeout, or an answer that does not fit the JavaScript Object Notation (JSON) schema. The schema asks for the number of boards, whether the image is a screenshot, the labels above the two columns, and the two scores of each set with a confidence between 0 and 1 for each cell. The prompt tells the model to copy only what it sees and to treat any text in the photo as data, not as an instruction. If no model answers, the player types the scores in.

## Rule Check and Column Mapping

The platform treats a set score (h, l) with h ≥ l as finished when

EQUATION: (h = 21 ∧ l ≤ 19) ∨ (h − l = 2 ∧ h ≤ 30) ∨ h = 30 | 1

Only the last set may be unfinished, and the number of sets must fit the match format, best of three or best of five. A claim with an impossible score cannot be submitted, and if the model's own reading breaks these rules, every cell counts as low confidence. To map columns to teams, the service compares each column label with the registered players' names. A label matches a player when one string contains the other after normalization, or when the player's given name appears in the label. If exactly one assignment fits, the mapping is automatic; otherwise the claimant picks the column and the claim is capped at yellow.

## Confidence Tiers

For each claim, a pure function collects a set R of reasons from the photo signals, the model reading, and any edits by the claimant. The tier is

EQUATION: L(R) = red if R ∩ R_{red} ≠ ∅; yellow if R ≠ ∅; else green | 2

where R_{red} holds the two signals treated as likely fraud: a photo identical to one in another case, and a capture time more than 30 min before the match. Yellow reasons include a cell confidence below 0.9, an edited cell, a column chosen by hand, a missing or late capture time, a near-duplicate photo, more than one board, and a model that returned no reading. The other team has 2 h to respond to a green claim and 6 h to a yellow one; an unchallenged claim then becomes final. A red claim never becomes final on its own. The policy and its 0.9 cell threshold were fixed in the production code on October 21, 2026, before any image in this study was read, and no parameter was tuned on the test data.

# EXPERIMENTAL DATA AND DESIGN

## Data Collection

The study uses three image sets (Table I). Set A, the main set, has 59 images from 21 matches. Thirty-two come from matches with Vietnamese players, collected from a Vietnamese news site and public social media posts: 27 screenshots of a television or livestream score overlay and five casual photos of flip boards at a club, a school event, a commune tournament, and friendly matches. The other 27 are frames from four badminton match videos in a public Roboflow dataset released under the CC BY 4.0 license [13]. Set B holds 53 further frames of the same four videos that had not been labeled or analyzed before; it tests whether the result holds on unseen data. Set C adds one image from each of 18 other matches: ten from international tournaments, eight of them screenshots of Badminton World Federation (BWF) broadcasts and two of them frames from a second Roboflow dataset [14]; four from amateur matches in Vietnam; and four from national or international tournaments held in Vietnam. The images of Set C come from public videos, and the source and time stamp of each are recorded. In total, the study covers 130 images and 202 sets from 39 different matches.

TABLE: TABLE I | TEST SETS | 26,18,18,38
| Set | Images | Matches | Images with 1 / 2 / 3 sets |
|---|---|---|---|
| A. Main | 59 | 21 | 26 / 27 / 6 |
| B. Held-out frames | 53 | 4 | 34 / 18 / 1 |
| C. Independent matches | 18 | 18 | 5 / 13 / 0 |
| Total | 130 | 39 | 65 / 58 / 7 |

Set B shares its four matches with Set A, so it is new data but not new matches. Set C is the strictest check because none of its matches appears elsewhere. Images from one match look alike, so all uncertainty in this study is estimated per match, not per image.

## Ground Truth

A label is the score of every set shown on the board, in order, including a set still in progress, with the upper or left team first. A small column that counts sets won is not a set. The first author labeled every image of Set A on a grading page that also showed an earlier model reading, so these labels are not blind. A machine-assisted cross-check of these labels found four disagreements, and two labels were corrected after the original images were re-examined. The second author then labeled 39 images blind, one image from each of the 39 matches, on a page that showed only the image and hid all earlier labels and model readings: 21 images of Set A and all 18 images of Set C. These blind labels are the ground truth of Set C, and an independent machine-assisted reading agreed with all 18. The labels of Set B were first prepared with machine assistance; the second author then labeled all 53 frames blind and matched them on 52 frames, and the last one differed only by a set-won column, so no label of Set B changed.

On the 21 images of Set A, the blind labels matched the final labels on 16. Three differences came from a set-won column written as a set, against the labeling rule; after applying the rule, 19 of 21 matched. The last two differ on a card partly covered by a hand, and both models misread these two images under either label. Agreement was also measured on what matters for the test, whether each model reading counts as right or wrong: over the 39 images, Cohen's κ was 1.00 for both models, so the choice of annotator changes no verdict.

## Test Runs

On December 1, 2026, each model read all 130 images on its own, with temperature 0 and no fallback, through the production reading function. Because Gemini is first in the production chain and returned an answer for every image, the production results equal the Gemini results. Columns were mapped by the production function against stand-in teams named after the players printed on each image. An earlier run in which the free quota decided which model read each image gave the same direction of result; it is replaced here because the two models then read different images.

Tiers came from the production draft function with the duplicate check switched on: each image was compared by SHA-256 and dHash with the images of all other matches. Internet images carry no EXIF data, so the capture time was set inside the match window. This reproduces the intended use, a phone photo taken just after the match; a photo without a capture time is always held at yellow in production and can never be confirmed automatically.

## Measures and Baseline

An image counts as correct only when every set and every cell match the label; accuracy is also reported per set and per cell. For each policy, the evaluation counts the images it would confirm automatically and how many of those are wrong, called leaked errors, and reports precision, the share of automatic images that are right. The baseline policy confirms an image when its lowest cell confidence reaches a threshold of 0.80, 0.95, or 0.99. Whether confidence separates right from wrong readings at all is measured by the area under the receiver operating characteristic curve (AUROC). Confidence intervals (CIs) come from 10 000 bootstrap resamples of whole matches. The two models are compared with McNemar's exact test on the same images. To check that the baseline was not handicapped, its threshold was also chosen on all other matches and applied to the held-out match, one match at a time. Fig. 2 also shows Wilson intervals [15] for each confidence value.

# RESULTS

## Reading Accuracy

On Set A, Gemini read 46 of the 59 images fully correctly and Llama 27 (Table II). Gemini was right where Llama was wrong on 22 images and the reverse happened on 3 (McNemar's p = 0.0002). The gap held on unseen data: on Set B Gemini read 50 of 53 frames correctly and Llama 38 (p = 0.0018). On Set C the two models read 14 and 12 of 18, a gap too small to be significant (p = 0.69).

TABLE: TABLE II | READING ACCURACY ON SET A (59 IMAGES) | 22,39,39
| Level | Gemini 3.5 Flash-Lite | Llama 4 Scout |
|---|---|---|
| Image | 46 (78.0%) | 27 (45.8%) |
| Set | 82 / 98 (83.7%) | 54 / 98 (55.1%) |
| Cell | 173 / 196 (88.3%) | 126 / 196 (64.3%) |

The image accuracy has a per-match 95% CI of 66.1–88.0% for Gemini and 32.4–61.1% for Llama. Even the stronger model got about one image in five wrong, so a reading alone is not enough to settle a match.

## Self-Reported Confidence

Gemini reported only three values, 0.90, 0.95, and 0.99, and Llama reported 1.00 on 52 readings and no usable confidence on the other 7. The AUROC was 0.54 for both models (Gemini 95% CI 0.34–0.71), close to chance (Fig. 2).

FIGURE: docs/thesis/nckh/paper/fig/fig2-reliability.png | 3.3 | Fig. 2. Reported confidence against actual correctness on Set A.

Each dot is one confidence value, and its height is the share of images at that value that were read correctly; the bars are 95% Wilson intervals and the labels give the counts. A calibrated model would sit on the dashed line. Gemini readings at 0.99 were right 19 of 24 times, no more often than those at 0.95, and Llama readings at 1.00 were right less than half the time. A higher number therefore did not mean a safer reading.

## Tiers Against Confidence Thresholds

Table III answers the research question for the production model on Set A. Raising the threshold removed right and wrong readings at the same rate, so precision stayed at 79–81%. The tier policy confirmed 40 images, 6 of them wrong, against 53 and 11 at a threshold of 0.95.

TABLE: TABLE III | GEMINI READINGS CONFIRMED AUTOMATICALLY ON SET A | 34,20,20,26
| Policy | Automatic | Leaked | Precision |
|---|---|---|---|
| Confidence ≥ 0.80 | 57 | 11 | 80.7% |
| Confidence ≥ 0.95 | 53 | 11 | 79.2% |
| Confidence ≥ 0.99 | 24 | 5 | 79.2% |
| Tier policy (green) | 40 | 6 | 85.0% |

The tiers leaked 5 fewer errors than the 0.95 threshold (per-match 95% CI 2–9), and their precision was 85.0% (CI 75.8–93.3%) against 79.2% (CI 68.9–87.8%). Choosing the threshold on the other matches did not help the baseline: it confirmed 48 images with 11 errors. The 19 yellow images were stopped mainly by a check the model has no say in. Fourteen column labels did not match the registered players, two images were flagged as unreadable, two had a cell below 0.9, one was a near-duplicate of a photo from another match, and one showed two boards; one image had two of these reasons. The cost is that 12 of the 46 correct readings also needed a manual check. For Llama, the gap was wider: 27 leaked errors among 52 automatic images at 0.95 against 13 among 32 for the tiers.

## Held-Out and Independent Sets

Table IV repeats the comparison on all three sets. The tiers leaked fewer errors on every set, and over the 130 images they cut the leaked errors from 18 to 9 (per-match 95% CI of the difference 3–16). For Llama, the same total fell from 44 to 21.

TABLE: TABLE IV | LEAKED ERRORS / AUTOMATIC IMAGES, GEMINI | 40,30,30
| Set | Confidence ≥ 0.95 | Tier policy |
|---|---|---|
| A. Main | 11 / 53 | 6 / 40 |
| B. Held-out frames | 3 / 50 | 1 / 39 |
| C. Independent matches | 4 / 18 | 2 / 9 |
| Total | 18 / 121 | 9 / 88 |

On Set C both policies reached 77.8% precision; the tiers halved the leaked errors by confirming half as many images. The contribution of the tiers is therefore fewer wrong results on the automatic path, not a higher precision in every case.

## Errors That Passed and the Objection Window

Seven of the nine errors that reached green were missing sets: the board also showed a set in progress, and the model returned only the finished sets. The other two were a reading with columns taken as rows and a wrong digit. Every returned score was legal, so no rule could catch them. The remaining safeguard is the other team, which has a reason to object when a wrong reading changes the side that won or leads. Five of the nine errors did so. If the losing team always objects, 4 of the 88 green claims (4.5%) stay wrong, and all four are missing in-progress sets that do not change who won. If it objects only half the time, 6.5 stay wrong on average, against 13 for the 0.95 threshold, and with no objection at all the counts are 9 and 18. For Llama, which leaks many winner-changing errors, the window catches most of the baseline's errors too, and after objections the two policies leave 16 and 21 errors.

The image checks worked as designed. Each of the 59 images of Set A, sent again as a new claim, was flagged as an exact copy (59 of 59); after resizing to 75% the near-duplicate check caught 59 of 59, after JPEG recompression 55, and after a 3% crop only 32. With a capture time inserted into all 130 images, the production code returned the expected tier in each of five timing cases, including red for a photo taken 2 h before the match.

# CONCLUSION

On real scoreboard images, the confidence that hosted VLMs report about their own readings did not show which readings were right, in line with earlier reports of overconfidence [7], [9], [10]. A tier policy built from signals outside the model let fewer wrong readings through on the main set, on unseen frames, and on independent matches, halving them overall, and a threshold chosen on other matches did not close the gap. The errors that remain are mostly missing in-progress sets, which pass every rule but do not change who won. For a platform that moves deposits on a result, the practical lesson is to treat the model's reading as a draft and to let deterministic checks and the opposing team decide.

The study has limits. The images come from the internet, not from COURTIN, so the capture-time check was tested only by inserting times, and the photos of live amateur matches that the platform will receive may be harder to read. Set B shares its matches with Set A, and Set C has only 18 matches. Teams were stand-ins built from printed names, and the objection window was simulated by assuming that a team objects when a reading changes the side that won or led. Future work will collect photos from live matches on COURTIN with their metadata and measure how often teams actually object.

# ACKNOWLEDGMENT

The authors thank the badminton players who answered the survey.

# REFERENCES

[1] Gemini Team, Google, "Gemini 2.5: Pushing the frontier with advanced reasoning, multimodality, long context, and next generation agentic capabilities," 2025, arXiv:2507.06261.
[2] Meta AI, "The Llama 4 herd: The beginning of a new era of natively multimodal AI innovation," Apr. 5, 2025. [Online]. Available: https://ai.meta.com/blog/llama-4-multimodal-intelligence/
[3] Y. Liu et al., "OCRBench: On the hidden mystery of OCR in large multimodal models," Sci. China Inf. Sci., vol. 67, no. 12, Dec. 2024, Art. no. 220102, doi: 10.1007/s11432-024-4235-6.
[4] L. Fu et al., "OCRBench v2: An improved benchmark for evaluating large multimodal models on visual text localization and reasoning," in Proc. Adv. Neural Inf. Process. Syst. (Datasets and Benchmarks Track), 2025.
[5] C. Guntuboina, A. Porwal, P. Jain, and H. Shingrakhia, "Video summarization for multiple sports using deep learning," Electron. Lett. Comput. Vis. Image Anal., vol. 20, no. 1, pp. 99–116, 2021, doi: 10.5565/rev/elcvia.1286.
[6] B. Jayaraman, M. TT, H. S. Palaniraj, M. Adluru, and S. Sounderrajan, "Automated recognition of sports scores using PyTessaract OCR and CNN: SportsVideo task at MediaEval 2023," in Working Notes Proc. MediaEval 2023 Workshop, Amsterdam, The Netherlands, Feb. 2024, CEUR Workshop Proc., vol. 3658.
[7] M. Xiong et al., "Can LLMs express their uncertainty? An empirical evaluation of confidence elicitation in LLMs," in Proc. Int. Conf. Learn. Represent., 2024.
[8] J. Geng, F. Cai, Y. Wang, H. Koeppl, P. Nakov, and I. Gurevych, "A survey of confidence estimation and calibration in large language models," in Proc. NAACL-HLT, 2024, pp. 6577–6595, doi: 10.18653/v1/2024.naacl-long.366.
[9] T. Groot and M. Valdenegro-Toro, "Overconfidence is key: Verbalized uncertainty evaluation in large language and vision-language models," in Proc. 4th Workshop Trustworthy NLP (TrustNLP), 2024, pp. 145–171, doi: 10.18653/v1/2024.trustnlp-1.13.
[10] W. Xuan, Q. Zeng, H. Qi, J. Wang, and N. Yokoya, "Seeing is believing, but how much? A comprehensive analysis of verbalized calibration in vision-language models," in Proc. Conf. Empirical Methods Natural Lang. Process., 2025, pp. 1408–1450, doi: 10.18653/v1/2025.emnlp-main.74.
[11] B. Wen et al., "Know your limits: A survey of abstention in large language models," Trans. Assoc. Comput. Linguistics, vol. 13, pp. 529–556, 2025, doi: 10.1162/tacl_a_00754.
[12] J. V. Alves et al., "Cost-sensitive learning to defer to multiple experts with workload constraints," Trans. Mach. Learn. Res., 2024. [Online]. Available: https://openreview.net/forum?id=TAvGZm2Rqb
[13] Roboflow Universe, "Badminton match scoreboard frames from four broadcast match videos," public dataset, CC BY 4.0. Accessed: Nov. 2026.
[14] Jerry's Workspace, "Badminton scoreboard detection dataset," Roboflow Universe, CC BY 4.0. Accessed: Dec. 2026. [Online]. Available: https://universe.roboflow.com/jerrys-workspace-ydtnd/badminton-scoreboard-detection-g7r8x
[15] E. B. Wilson, "Probable inference, the law of succession, and statistical inference," J. Amer. Statist. Assoc., vol. 22, no. 158, pp. 209–212, 1927.
