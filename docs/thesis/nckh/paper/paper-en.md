% Nguồn bài báo NCKH (IEEE, short paper 5 trang). Dựng file Word: node ai-notes/nckh-paper/build-paper.mjs
% Quy ước: "% " là ghi chú, không in. [NHÓM VIẾT: ...] là chỗ nhóm tự viết (tô vàng). [PENDING: ...] là chỗ chờ dữ liệu.
% Bản 7 trang trước đó (2 thực nghiệm, có RAG): ai-notes/nckh-paper/paper-en.before-short.md
% Theo góp ý của thầy (12/11/2026): 1 RQ, 5 trang, ≤ 15 tài liệu, hình ít chữ, bảng đơn giản, mô tả kỹ dữ liệu và thiết kế thực nghiệm.

TITLE: Confidence-Tiered Match Result Confirmation from Scoreboard Photos Using Vision-Language Models

AUTHORS: Tuan Anh Nguyen, Chi Tien Tran, and Nam Huynh

ABSTRACT: COURTIN is a badminton platform for amateur players in Vietnam. Players pay a deposit to join a ranked match and the platform settles it from the result, so a wrong result moves real money. Players upload a photo of the scoreboard, hosted vision-language models read it, and the platform's own code then decides whether the reading may be confirmed without a person. This study asks one question: does a tier policy built from scoring rules, team-name matching, and image signals pick safe readings better than a threshold on the model's own confidence? The production reading pipeline was run on 59 real scoreboard images, 32 collected from news sites and social media and 27 taken from public match videos, and every reading was compared with the true score entered by a person. The models read every set correctly in 64.4% of the images. Their self-reported confidence did not separate right from wrong readings: a threshold of 0.95 would have confirmed 55 images automatically, and 19 of them were wrong. The tier policy confirmed 36 images, 7 of them wrong, and sent 14 of the 21 wrong readings back to the user. Most of the errors that remained were missing sets that no rule can catch, which is why the other team's objection window stays in the loop.

IMPACT: Platforms that hold deposits until a match result is agreed need a cheap and safe way to check results. Only 30% of the surveyed badminton players would let an artificial intelligence confirm results on its own, and the test supports that caution: the confidence numbers from hosted models did not tell right readings from wrong ones. Treating a scoreboard photo as a draft and letting rule checks, team-name matching, and the other team's objection window do the gating cut the wrong readings on the automatic path from 19 to 7. Other amateur sports with visible scoreboards can reuse the same setup.

KEYWORDS: Badminton, confidence calibration, human-in-the-loop, optical character recognition, vision-language models

# INTRODUCTION

Many amateur badminton players in Vietnam now book courts and find opponents online. On COURTIN, the platform examined in this study, a player can turn a court booking into a ranked match. Everyone who joins pays a deposit, and after the match the platform pays the court fee and splits the rest by the result. A wrong result therefore moves real money and changes the players' ratings.

Typed results are easy to dispute, and an administrator cannot review every match. Players already photograph the scoreboard when a match ends, so COURTIN uses that photo as the evidence and lets a hosted vision-language model (VLM) read it. A survey of players shows why this needs care. Of 41 respondents, 30 play regularly, and only 9 of those 30 (30.0%) would trust a system that reads the scoreboard with artificial intelligence and confirms the result when the other team does not object.

The obvious design is to accept a reading when the model says it is confident. That design should not be trusted without a test, so this study answers one research question: on real scoreboard photos, does a tier policy built from scoring rules, team-name matching, and image signals choose which VLM readings to confirm automatically more safely than a threshold on the model's own confidence?

The paper makes three contributions. It describes the confirmation pipeline that runs in COURTIN. It reports a test on 59 real scoreboard images with human-entered true scores, using the production code. It also shows which errors got past each policy and why, which identifies what the remaining safeguards must catch. Section II covers related work, Section III the pipeline, Section IV the data and test design, Section V the results, and Section VI the discussion and conclusion.

# RELATED WORK

Large multimodal models such as Gemini 2.5 [1] and Llama 4 [2] read text in images without task-specific training. OCRBench [3] and OCRBench v2 [4] report that these models read clean printed text well but still make mistakes on unusual layouts, fine-grained digits, and layout reasoning. Earlier sports systems located the scoreboard with a trained detector and then ran a separate optical character recognition (OCR) step [5]. No model is trained here; a hosted VLM only copies the digits and names, and the platform's code decides who won.

Whether a model's stated confidence can be trusted has been studied for language models [6], [7] and for VLMs [8], [9]. The common finding is overconfidence: models often report confidence near the maximum while being wrong much more often than that. Guo et al. [10] measured this gap with the expected calibration error (ECE). Abstention research [11] asks when a model should refuse to answer or hand the case to a person. The tier policy proposed here is a practical form of abstention: a claim the policy does not trust is not dropped but sent back to a person.

# PROPOSED METHOD

## Pipeline in COURTIN

Fig. 1 shows how a result claim moves through the system. After a ranked match, any player in it can submit one to five photos of the scoreboard. The matchmaking service reads them, checks them, assigns a tier, and starts a response window for the other team. The finance service settles the deposits only once the result is final, and no model ever decides the winner or an amount of money.

FIGURE: docs/thesis/nckh/paper/fig/fig1-pipeline-vertical.png | 3.5 | Fig. 1. Confirmation pipeline in COURTIN.

Blue boxes are the only places where a model runs; it copies digits and names and nothing else. Grey boxes are deterministic platform code, which checks the scores, maps the columns, assigns the tier, and settles the deposits. Orange boxes are people. Green and yellow claims differ only in how long the other team has to answer, while a red claim always goes to an administrator. If the other team objects, the case moves to a separate dispute process that this paper does not test.

## Reading the Photos

Photos are uploaded at full quality to private object storage, because compressing them in the browser would strip the metadata that the checks need. From each photo the service takes the capture time from its exchangeable image file format (EXIF) metadata, a SHA-256 checksum to catch a photo reused from another case, and a 64-bit difference hash to flag a near-duplicate. The model gets a copy resized to at most 1600 pixels on the longer side.

Each photo goes through a fallback chain of hosted VLMs: Gemini 3.5 Flash-Lite first, then Llama 4 Scout 17B on Cloudflare Workers AI, then two more free-tier providers. Every call uses temperature 0 and a 12-s timeout, and one upload has a 30-s budget in total. The chain moves to the next provider on a rate limit, a server error, a timeout, or an answer that does not fit the JavaScript Object Notation (JSON) schema. The schema asks for the number of boards, whether the image is a screenshot, the labels above the two columns, and the two scores of each set with a confidence between 0 and 1 for each cell. The prompt tells the model to copy only what it sees and to treat any text in the photo as data, not as an instruction. If all providers fail, the player types the scores in.

## Rule Check and Column Mapping

The platform treats a set score (h, l) with h ≥ l as finished when

EQUATION: (h = 21 ∧ l ≤ 19) ∨ (h − l = 2 ∧ h ≤ 30) ∨ h = 30 | 1

Only the last set may be unfinished, and the number of sets must fit the match format, best of three or best of five. A claim with an impossible score cannot be submitted, and if the model's own reading breaks these rules, every cell counts as low confidence. To map columns to teams, the service compares each column label with the registered players' names. A label matches a player when one string contains the other after normalization, or when the player's given name appears in the label. If exactly one assignment fits, the mapping is automatic; otherwise the claimant picks the column and the claim is capped at yellow.

## Confidence Tiers

For each claim, a pure function collects a set R of reasons from the photo signals, the model reading, and any edits by the claimant. The tier is

EQUATION: L(R) = red if R ∩ R_red ≠ ∅; yellow if R ≠ ∅; else green | 2

where R_red holds the two signals treated as likely fraud: a photo identical to one in another case, and a capture time more than 30 min before the match. Yellow reasons include a cell confidence below 0.9, an edited cell, a column chosen by hand, a missing or late capture time, a near-duplicate photo, more than one board, and a model that gave no answer. The other team has 2 h to respond to a green claim and 6 h to a yellow one; an unchallenged claim then becomes final. A red claim never becomes final on its own and goes to an administrator. If the other team objects, the case leaves this pipeline for a separate dispute process that this paper does not evaluate.

# EXPERIMENTAL DATA AND DESIGN

## Data Collection

The test set was built from two sources (Table I). The first is 32 photos of matches with Vietnamese players, collected from a Vietnamese news site and from public social media posts. Twenty-seven of them are screenshots of a television or livestream score overlay, and five are casual photos of flip boards at a club, a school event, a commune tournament, and friendly matches. The second source is a public Roboflow dataset of badminton match videos released under the CC BY 4.0 license [12]. In all, the pipeline was run on 112 images: the 32 photos and 80 Roboflow frames. The product owner then typed in true scores and graded the results. Only the images that the product owner finished grading were kept: all 32 photos and 27 of the 80 frames, which come from four matches (10, 6, 6, and 5 frames). A separate set of 20 synthetic images was discarded and is not part of this test. Because no model was trained or tuned, every image is a test image.

TABLE: TABLE I | TEST SET | 34,14,26,26
| Source | Images | Images with 1 / 2 / 3 sets | Read by Gemini / Llama |
|---|---|---|---|
| News site and social media | 32 | 17 / 12 / 3 | 22 / 10 |
| Roboflow match videos | 27 | 8 / 16 / 3 | 18 / 9 |
| Total | 59 | 25 / 28 / 6 | 40 / 19 |

The 59 images hold 99 sets in total, and most images show one or two sets. The last column reflects the free quota, not a design choice, so the two models did not see the same mix of images.

## Ground Truth

On a grading page that showed each photo next to the model's reading, the product owner typed in the true score of every set and graded two five-point scales. The first scale rates the reading (5: every set right; 3: a set missing or extra; 1: wrong winner or columns read as rows). The second rates the team assignment (5: automatic by name; 3: the claimant had to pick the column; 1: teams swapped). The objective measures in this paper use only the typed true scores; the two scales are reported as a cross-check.

## Test Runs

Every image went through the production reading function and fallback chain on November 9, 2026. The model for each image was not chosen by hand: Gemini read 40 images until its free quota ran out, and Llama 4 Scout read the other 19. Two images got no answer from any provider. Columns were mapped by the production function against stand-in teams named after the players printed on each image, with the first-listed player as team A.

Tiers came from the production draft function, with one change. Internet images carry no EXIF data, so every capture time and the match window were set to the time of the run, and the duplicate and multiple-board flags were fixed to false. No capture-time, duplicate, or red reason could appear, and only four signals could lower a tier: a cell confidence below 0.9, a failed automatic column mapping, a missing model answer, and more than one board reported by the model.

## Measures and Baseline

An image counts as correct only when every set and every cell match the true score. Accuracy is also reported per set and per cell, with missing or extra sets counted as wrong, and whether the reading names the right leading side. For each policy, the evaluation counts the images it would confirm automatically and how many of those are wrong, and reports precision, the share of automatic images that are right. The baseline policy confirms an image when the lowest cell confidence reaches a threshold; the tested thresholds are 0.80, 0.95, 0.99, and 1.00. To see whether confidence separates right from wrong readings at all, the evaluation reports the area under the receiver operating characteristic curve (AUROC) and

EQUATION: ECE = Σ_m (|B_m| / n) · |acc(B_m) − conf(B_m)| | 3

where B_m is the set of images with the m-th distinct confidence value. Proportions come with Wilson 95% confidence intervals (CIs) [13], the AUROC interval comes from 10 000 bootstrap resamples, and the two models are compared with Fisher's exact test.

# RESULTS

## Reading Accuracy

The models got every set right in 38 of the 59 images (Table II). Most wrong images had only one bad set, so accuracy is higher per set and per cell. Gemini read 30 of its 40 images correctly (75.0%) and Llama 4 Scout 8 of its 19 (42.1%; Fisher's exact test p = 0.020). The 38 images that got the top grade on the first scale were exactly the 38 images that the script marked correct.

TABLE: TABLE II | READING ACCURACY ON 59 IMAGES | 34,22,44
| Level | Correct | Accuracy (95% CI) |
|---|---|---|
| Image | 38 / 59 | 64.4% (51.7–75.4%) |
| Set | 75 / 100 | 75.0% (65.7–82.5%) |
| Cell | 163 / 200 | 81.5% (75.5–86.3%) |
| Leading side | 46 / 59 | 78.0% (65.9–86.6%) |

One image in three still had at least one error, so a reading alone is not enough to settle a match. The fallback model is the weak spot: Llama 4 Scout read 42.1% of its images correctly against 75.0% for Gemini, so accuracy drops whenever the Gemini quota runs out.

## Self-Reported Confidence

The models reported a confidence of 0.90 or more on 57 of the 59 images. The AUROC was 0.43 (95% CI 0.26–0.60), no better than chance, and the ECE was 0.306. Images reported at 1.00 were right in only 8 of 19 cases (Fig. 2).

FIGURE: docs/thesis/nckh/paper/fig/fig2-reliability.png | 3.3 | Fig. 2. Reported confidence against actual correctness on 59 images.

Each dot is one confidence value that the models reported, and its height is the share of images at that value that were read correctly; the bars are 95% intervals. A calibrated model would sit on the dashed line. The dots at 0.95 and 1.00 sit well below it: at 1.00 the models were right less than half the time, so high confidence did not mean a safe reading.

## Tiers Against Confidence Thresholds

Table III answers the research question. Raising the confidence threshold removed right and wrong readings at about the same rate, so precision stayed near two thirds. The tier policy confirmed fewer images but removed mostly wrong ones: 36 images went through automatically, 29 of them right (80.6%, 95% CI 65.0–90.2%), and 14 of the 21 wrong readings were sent back to the user. In total, 52 of the 59 images (88.1%) did not end up on the automatic path with a wrong reading. The cost is that 9 of the 38 correct readings also needed a manual check.

TABLE: TABLE III | IMAGES CONFIRMED AUTOMATICALLY BY EACH POLICY | 34,20,20,26
| Policy | Automatic | Wrong | Precision |
|---|---|---|---|
| Confidence ≥ 0.80 | 57 | 19 | 66.7% |
| Confidence ≥ 0.95 | 55 | 19 | 65.5% |
| Confidence ≥ 0.99 | 35 | 12 | 65.7% |
| Tier policy (green) | 36 | 7 | 80.6% |

Moving the threshold from 0.95 to 0.99 removed 20 images from the automatic path, but only 7 of them were wrong, so precision did not move. The tiers kept 36 images and let 7 wrong readings through instead of 19. They did better mainly because of a check the model has no say in: whether the column labels match the registered players. Most of the 23 yellow images were stopped there, not by a low confidence.

## Errors That Got Through

Table IV sorts the 21 wrong readings. Six of the seven that reached green were missing-set errors: the photo also showed an earlier or ongoing set, and the model returned only the finished sets. The scores it returned were legal, so no rule check could catch them. A stricter variant tried afterwards, with more rule checks and no 0–0 sets, let the same 7 wrong readings through.

TABLE: TABLE IV | ERROR TYPES AMONG 21 WRONG READINGS | 46,18,36
| Error type | Images | Reached green |
|---|---|---|
| Wrong digits | 9 | 1 |
| Missing set | 6 | 6 |
| Columns read as rows | 3 | 0 |
| No answer | 2 | 0 |
| Extra 0–0 set | 1 | 0 |

Missing sets are the dangerous case, because the remaining scores are still legal and every check passes. Columns read as rows never reached green, because the swapped scores break the scoring rules, and an empty answer is yellow by design.

# DISCUSSION AND CONCLUSION

On real scoreboard photos, the confidence that hosted VLMs report about their own readings did not show which readings were right, in line with earlier reports of overconfidence [6], [8], [9]. A tier policy built from signals outside the model cut the wrong readings on the automatic path from 19 to 7. The errors that remain are mostly missing sets, which pass every rule. In COURTIN a green claim is not final until the other team's window closes, and the team that a wrong reading hurts has every reason to object, so that window is the safeguard for what the tiers miss.

The test has clear limits. One person picked and graded the 59 images, the model for each image was not chosen at random, teams were stand-ins built from printed names, and the capture-time and duplicate checks were switched off because internet images carry no metadata. Future work will collect photos from live matches on COURTIN with their metadata, add a second grader, and measure how often the objection window catches the errors that reach green. The dispute step, in which a language model drafts rulings from retrieved rules, will also be evaluated.

# ACKNOWLEDGMENT

The authors thank the badminton players who answered the survey.

# REFERENCES

[1] Gemini Team, Google, "Gemini 2.5: Pushing the frontier with advanced reasoning, multimodality, long context, and next generation agentic capabilities," 2025, arXiv:2507.06261.
[2] Meta AI, "The Llama 4 herd: The beginning of a new era of natively multimodal AI innovation," Apr. 5, 2025. [Online]. Available: https://ai.meta.com/blog/llama-4-multimodal-intelligence/
[3] Y. Liu et al., "OCRBench: On the hidden mystery of OCR in large multimodal models," Sci. China Inf. Sci., vol. 67, no. 12, Dec. 2024, doi: 10.1007/s11432-024-4235-6.
[4] L. Fu et al., "OCRBench v2: An improved benchmark for evaluating large multimodal models on visual text localization and reasoning," in Proc. Adv. Neural Inf. Process. Syst. (Datasets and Benchmarks Track), 2025.
[5] C. Guntuboina, A. Porwal, P. Jain, and H. Shingrakhia, "Deep learning based automated sports video summarization using YOLO," Electron. Lett. Comput. Vis. Image Anal., vol. 20, no. 1, pp. 99–116, 2021, doi: 10.5565/rev/elcvia.1286.
[6] M. Xiong et al., "Can LLMs express their uncertainty? An empirical evaluation of confidence elicitation in LLMs," in Proc. Int. Conf. Learn. Represent., 2024.
[7] J. Geng, F. Cai, Y. Wang, H. Koeppl, P. Nakov, and I. Gurevych, "A survey of confidence estimation and calibration in large language models," in Proc. NAACL-HLT, 2024, pp. 6577–6595, doi: 10.18653/v1/2024.naacl-long.366.
[8] T. Groot and M. Valdenegro-Toro, "Overconfidence is key: Verbalized uncertainty evaluation in large language and vision-language models," in Proc. 4th Workshop Trustworthy NLP (TrustNLP), 2024, pp. 145–171.
[9] W. Xuan, Q. Zeng, H. Qi, J. Wang, and N. Yokoya, "Seeing is believing, but how much? A comprehensive analysis of verbalized calibration in vision-language models," in Proc. Conf. Empirical Methods Natural Lang. Process., 2025, pp. 1408–1450, doi: 10.18653/v1/2025.emnlp-main.74.
[10] C. Guo, G. Pleiss, Y. Sun, and K. Q. Weinberger, "On calibration of modern neural networks," in Proc. 34th Int. Conf. Mach. Learn., 2017, pp. 1321–1330.
[11] B. Wen et al., "Know your limits: A survey of abstention in large language models," Trans. Assoc. Comput. Linguistics, vol. 13, pp. 529–556, 2025, doi: 10.1162/tacl_a_00754.
[12] Badminton match scoreboard video frames (public dataset, four match videos), Roboflow Universe, CC BY 4.0, accessed Nov. 2026.
[13] E. B. Wilson, "Probable inference, the law of succession, and statistical inference," J. Amer. Statist. Assoc., vol. 22, no. 158, pp. 209–212, 1927.
