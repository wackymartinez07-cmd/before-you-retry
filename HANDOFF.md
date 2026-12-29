# Synthetic replay, not a new Chrome bug

**Part:** Support after an approved action loses its confirmation. The same chat interruption can lead to three different support replies. The shop’s saved references decide which one applies.

## Reproduce

1. Open [Before You Retry](https://wackymartinez07-cmd.github.io/before-you-retry/) or [run it locally](README.md#run-locally). Leave **Case A** selected. The visitor intended to buy one desk lamp. Read the initial advice before opening the record.
2. Select **Check shop record** twice. Compare the request IDs with the saved references, then read the follow-up.
3. Select **Case B** and check again. Open the help article and **For the shop owner**. Switch to **Case C**, check its record and return to A.

No step places an order. These times are illustrative inputs in [cases.js](docs/cases.js), not browser timings or logs.

| Case A | Event | Request ID |
| --- | --- | --- |
| +0 ms | Order approved | — |
| +10 ms | Request delivered | `REQ-A` |
| +16 ms | Request delivered | `REQ-A` |
| +22 ms | Request delivered | `REQ-A` |
| +30 ms | Answer stopped | — |

## Expected and observed

Each case opened with **Approved · Answer stopped · Outcome unknown**. No references were visible until the check. The browser showed the following results on both screen sizes:

| Case | Expected from the record | Observed in Chromium |
| --- | --- | --- |
| A | Count distinct orders, not deliveries. | **One order found**. Three deliveries, one saved reference: `SHOP-1042`. Checking again still showed one order. Support advised against reordering. |
| B | An unavailable lookup cannot establish failure. | **Outcome unknown**. The record said **Lookup unavailable**, not zero orders. Support recommended order history, then contacting the shop with the approximate time. |
| C | Ask the shop to review both references. | **Possible duplicate**. The shop listed `SHOP-2081` and `SHOP-2082` for the lamp. Support advised against reordering and asked for a review of both. |

All three showed **Payment status unknown**. These records cannot establish a charge, fulfillment, cancellation or refund. B supplies no delivery evidence. C does not explain why there are two orders. A merchant should compare the request IDs and saved orders, then check payments separately with its payment provider.

## Test conditions

- **Date and demo source:** 29 December 2026, [63fa0e1484522ed5dd4eba97dc08eade50e7ff06](https://github.com/wackymartinez07-cmd/before-you-retry/commit/63fa0e1484522ed5dd4eba97dc08eade50e7ff06). The [walkthrough](https://wackymartinez07-cmd.github.io/before-you-retry/walkthrough.webm) separates the replay of A and B from the live check below.
- **Public deployment:** The same desktop and narrow-screen checks passed on GitHub Pages. The signed-out page, scripts, stylesheet and recording matched the tested files. The recording played in Chromium.
- **Browser and OS:** Chromium 161.0.8219.4 on Fedora Linux 45, Playwright 1.66.1, 1280×800 and 390×844 CSS pixels. These are desktop browser viewports, not a physical phone.
- **SDK:** [AI Connect Elements 0.1.30](https://github.com/tensorpass/aiconnect/commit/9183524b97d4e01b9caff5df0affab99c162cf2e). After opt-in, the real inline chat opened with an empty input. Switching cases discarded the old element, including during a delayed script load. Each new element’s `read_shop_record` returned just that case’s facts when invoked directly by the test.
- **Failure checks:** With external requests blocked, A → B → C → A worked by keyboard and pointer. A blocked SDK offered a manual retry. Chromium also rejected an empty script response against the integrity hash. The record remained usable. With JavaScript off, the initial advice was still readable.
- **Automated tests:** Clean browser contexts, no AI Wallet, no signed-in account and no question submitted by automation. Calling the tool directly tests the interface, not inference.
- **Guards:** Default question and answer guards, `approval="ask"`. The only tool is read-only and accepts no arguments. No guard change is proposed.

## Live check

On 29 December 2026, a person opened Case A on the public site in a Chromium-based browser on Linux (reported Chrome 156.0.8078.159), checked the record, opened AI Connect and submitted one question:

> Check the shop record. Should I place this order again? Include the order reference if there is one.

Neither the question nor the system instructions supplied the reference. The completed turn showed `read_shop_record` as **done** and the result card **Shop record read: SHOP-1042**. The card appears only when the tool name and the result string match the selected case. It does not depend on what the answer says.

The answer named one saved desk lamp order, noted the missing payment information and suggested checking order history or contacting the shop. It didn’t advise reordering. It also pointed out that the record doesn’t link `REQ-A` directly to the reference. The shop panel still showed **One order found** and **Payment status unknown**.

This confirms one provider-backed lookup and answer, not a guarantee about other models, availability or future replies. The chat showed **TensorPass Quick**. It did not identify an underlying model version or establish the account’s billing tier.

### AI models and roles

- OpenAI GPT-6.3 Astra: wrote the demo and tests, ran the synthetic reproduction and prepared this report.
- TensorPass Quick (displayed name): called the read-only tool and answered the live Case A question.

## Related evidence

In [#1113](https://github.com/tensorpass/aiconnect/issues/1113), a visitor stopped an answer after approval and the demo bookshop still placed the order. [PR #1358](https://github.com/tensorpass/aiconnect/pull/1358) already changed the visible label to “Outcome unknown.” The [UI regression test](https://github.com/tensorpass/aiconnect/blob/79b2bab8c31c2f4a7d7b1407c6831016c322077f/packages/react/src/parts.test.ts#L238-L254) checks the label. This replay asks what support should say next. It does not reproduce the old UI.

Separately, the [0.1.30 release note](https://tensorpass.app/blog/announcements/releases/ai-connect-0-1-30) reports that Chrome delivered one order request to a test shop three times in 12 ms on 24 December. The [delivery regression test](https://github.com/tensorpass/aiconnect/blob/79b2bab8c31c2f4a7d7b1407c6831016c322077f/packages/core/src/idempotencyKey.test.ts#L51-L61) expects one order after three deliveries of one call, then a second order after a fresh call for the same lamp. The [merchant guide](https://tensorpass.app/docs/guides/mcp-tools#actions-that-must-run-once) explains how the shop can save the call ID with the order and avoid writing another order for that ID.

I read both upstream tests but didn’t run them. Neither example establishes duplicate charges or how often an interruption occurs in production.
