# The chat stopped after I approved my order. Should I place it again?

**Not yet.** Check what the shop saved first. A stopped answer doesn’t tell you whether the shop received the order or took payment.

**Before You Retry** is an independent support demonstration built with TensorPass AI Connect. The shop, lamp purchase and records are fictional. Nothing here places an order or takes a payment.

## Try it in 30 seconds

1. In **Case A**, select **Check shop record**. The same request appears three times, but the shop saved one order, `SHOP-1042`. Keep that reference. Don’t order again.
2. Choose **Case B** and check again. The chat stopped in exactly the same way. This time the shop’s records are unavailable. Check order history, then contact the shop if you’re still unsure. An unavailable lookup doesn’t mean the order failed.
3. In **Case C**, two references appear for one intended purchase. Ask the shop to review both. Two orders don’t prove two charges.

Open the help article for the visitor’s next steps or **For the shop owner** for the checks to make on the other side. The [engineering handoff](HANDOFF.md) gives the reproduction, browser results and upstream context.

## Walkthrough

[Watch the silent walkthrough (WebM)](docs/walkthrough.webm). It shows the support flow and the AI privacy notice, not a generated answer.

**Text equivalent:** A visitor asks whether to repeat a desk lamp order. Support asks them to wait. In A, three deliveries of `REQ-A` lead to one saved reference. Payment remains unknown. The reviewer switches to B. The lookup is unavailable, so support suggests checking order history and sharing the approximate time with the shop, without card details. The owner checks request IDs against saved orders and checks payment separately. The walkthrough ends at the optional chat, before any question is sent.

## Ask AI Connect

After checking a record, read the privacy notice and select **Ask AI Connect about this case**. Opening the chat loads the pinned Web Component from jsDelivr and sends TensorPass a site-use event. No question is sent automatically. If you choose to ask one, try “Check the shop record. Should I place this order again?”

The only tool, `read_shop_record`, takes no arguments. It can read the selected case’s fictional events, lookup availability and saved orders. It cannot switch cases, look up a customer, check a payment, place or cancel an order, issue a refund or contact support. The **Shop record read** note requires a completed turn with the matching tool name and exact result. The answer never changes the record or the support advice.

**Use only sample facts.** Free model providers may use questions and tool results for training. Don’t enter real customer, card, password or order information. A case can restore its own chat when you return. See [TensorPass privacy](https://tensorpass.app/privacy).

The record check works without an AI account or connection to a model. The real SDK and the read-only tool have been tested separately. **Live inference is unverified.** A loaded chat box alone isn’t proof of an answer or a tool call.

## Run locally

From the repository root, serve just the static site. It needs no npm install or build step.

```sh
python3 -m http.server 4173 --bind 127.0.0.1 --directory docs
```

Open `http://127.0.0.1:4173/`. To run the tests, leave that server running and use a second terminal with Node.js 24 and npm 11:

```sh
npm ci --ignore-scripts
npx --no-install playwright install chromium
npm test
BASE_URL=http://127.0.0.1:4173/ npm run test:browser
```

The browser checks cover keyboard navigation, narrow screens, blocked requests and switching cases while the SDK loads. The SDK checks need network access but submit no model prompts. The [site key](https://tensorpass.app/docs/quickstart/site-key) is public and tied to the registered hostname. Use your own key if you host a copy elsewhere.

## SDK credit

This demo loads [TensorPass AI Connect Elements 0.1.30](https://github.com/tensorpass/aiconnect/blob/9183524b97d4e01b9caff5df0affab99c162cf2e/packages/elements/README.md) with an integrity check. The SDK is distributed under [Apache License 2.0](https://github.com/tensorpass/aiconnect/blob/9183524b97d4e01b9caff5df0affab99c162cf2e/LICENSE). See its [NOTICE](https://github.com/tensorpass/aiconnect/blob/9183524b97d4e01b9caff5df0affab99c162cf2e/NOTICE). The demo is independent of TensorPass.
