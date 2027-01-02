# n8n-nodes-oversia

Your AI can spend and sign for you. Oversia makes it ask you first.

This n8n community node adds two nodes:

| Node | What it does |
| --- | --- |
| **Oversia** | Checks an action before your workflow or AI agent does it. Inside your limits it says go ahead. Over them, it asks a person. |
| **Oversia Trigger** | Starts a workflow when an ask is waiting, or when it is over. |

There is no approve operation. A person answers in Oversia, never in the workflow.

[Installation](#installation) · [Credentials](#credentials) · [Set a limit first](#set-a-limit-first) · [Operations](#operations) · [Trigger events](#trigger-events) · [Example workflow](#example-workflow) · [Errors](#errors)

## Installation

On a self-hosted n8n, as Owner or Admin:

1. Go to **Instance settings > Community nodes**.
2. Select **Install**.
3. Enter `n8n-nodes-oversia` in **Enter npm package name**.
4. Agree to the risks of using community nodes, then select **Install**.

More ways to install: [n8n's guide to community nodes](https://docs.n8n.io/integrations/community-nodes/installation-and-management/).

## Credentials

You need an [Oversia](https://oversia.ai) business account. API keys are not part of Oversia Personal.

1. Sign in to Oversia as the owner and open **API keys** ([oversia.ai/app/keys](https://oversia.ai/app/keys)).
2. Type a **Key name**, such as `n8n`.
3. Under **What it may do**, choose **Ask and log only**.
4. Select **Create key** and copy the key. It is shown once.
5. In n8n, create an **Oversia API** credential and paste it into **API Key**.
6. Leave **Base URL** as it is and select **Save**. n8n tests the connection.

### Which key do I need?

| Key in Oversia | Ask Before Acting | Get an Ask | Oversia Trigger | Can approve through the API |
| --- | --- | --- | --- | --- |
| **Ask and log only** (use this one) | Yes | Yes | Yes | No |
| **Everything, approvals too** | Yes | Yes | Yes | Yes |

An "ask only" key is enough for everything in this package. No operation or event here needs a full key. Keep full keys out of n8n, because a full key could approve an ask through Oversia's API.

## Set a limit first

Oversia holds an action only when one of your limits says so. **A new account has no limit for n8n, so every ask comes back as `go_ahead` until you add one.**

1. Run **Ask Before Acting** once. Oversia then lists an AI system called `n8n`.
2. In Oversia, open **AI tools & limits** and choose `n8n`.
3. Under **A single decision**, add a limit: **Name** `Large payment`, **Detail** `amount`, **Rule** `>`, **Value** `500`.

From then on, an ask with an amount over 500 waits for a person.

## Operations

### Ask Before Acting

Put it just before the step that spends, sends or signs.

| Parameter | Required | What to set |
| --- | --- | --- |
| **What Is About to Happen** | Yes | A few words the person will read, such as `Pay invoice INV-204` |
| **Amount** | Yes | What it costs now. `0` if nothing |
| **Kind** | Yes | Purchase or Booking, Payment, Subscription or Renewal, Loan, Finance or Pay Later, Message or Post, or Other |
| **Who Gets It** | No | The shop, supplier or service |
| **Currency** | No | Three letters, such as `EUR` |
| **Total to Pay Back** | No | Loans and pay later only |
| **AI System** | No | Whose limits apply in Oversia. Default: `n8n` |
| **Wait for the Answer (Minutes)** | No | See below. Default: `0` |

The fields that are not required are under **Additional Fields**.

Read `answer` in the output:

| `answer` | Meaning | What your workflow should do |
| --- | --- | --- |
| `go_ahead` | Inside your limits, or a person said yes | Act |
| `wait` | A person has been asked | Do not act yet |
| `no` | A person said no, or nobody answered in time | Do not act |

#### Wait for the Answer (Minutes)

- `0` returns straight away. If a person is asked, `answer` is `wait`.
- `1` to `15` keeps checking every 5 seconds for up to that many minutes, then returns the answer. If there is still none, `answer` is `wait`.
- For longer waits, leave it at `0` and use the **Oversia Trigger**.

### Get an Ask

Looks up one ask, for example after a Wait node.

| Parameter | Required | What to set |
| --- | --- | --- |
| **Ask ID** | Yes | The `id` that Ask Before Acting returned, such as `{{ $json.id }}` |

It returns the same fields as Ask Before Acting, with the latest `answer`.

### Use it with an AI Agent

Connect the **Oversia** node to the **Tool** input of an AI Agent and choose **Ask Before Acting**. Tell the agent in its instructions to call Oversia before it spends, sends or signs, and to act only on `go_ahead`. The agent can still skip a tool, so put Ask Before Acting in the workflow itself wherever a step must never run without it.

## Trigger events

The **Oversia Trigger** checks Oversia on the schedule you set under **Poll Times**. It has one parameter, **Event**. After you activate the workflow, its first check only notes what is already there, and later checks start the workflow for new asks.

### Ask Answered

- **Set:** Event = `Ask Answered`.
- **Starts when:** a person said yes or no, or nobody answered in time. A business ask ends by itself as a no after 7 days.
- **Use:** go on only when `answered_by` is `yes`.

| `answered_by` | `answer` | What happened |
| --- | --- | --- |
| `yes` | `go_ahead` | A person said yes |
| `no` | `no` | A person said no |
| empty, with `expired` = `true` | `no` | Nobody answered in time |

### Ask Waiting

- **Set:** Event = `Ask Waiting`.
- **Starts when:** an action is held and a person has to answer.
- **Use:** send a reminder to Slack or email, with the link in `answer_url`.

## Example workflow

Pay supplier invoices, and ask a person about the large ones. It uses the limit from [Set a limit first](#set-a-limit-first).

**Workflow 1: ask**

1. **Your invoice trigger** gives `number`, `total` and `supplier`.
2. **Oversia**, operation **Ask Before Acting**:
   - What Is About to Happen: `Pay invoice {{ $json.number }}`
   - Amount: `{{ $json.total }}`
   - Kind: `Payment`
   - Who Gets It: `{{ $json.supplier }}`
   - Currency: `EUR`
3. **IF** `{{ $json.answer }}` is equal to `go_ahead`:
   - true: pay the invoice
   - false: stop here. Workflow 2 takes over.

An invoice of €900 is over the limit, so step 2 returns (shortened):

```json
{
  "id": "dec_Lm0IXdTZTZ57Oa1",
  "answer": "wait",
  "asked_person": true,
  "answered_by": null,
  "what": "Pay invoice INV-204",
  "kind": "payment",
  "amount": 900,
  "currency": "EUR",
  "merchant": "Paper Supplies Ltd",
  "system": "n8n",
  "reasons": ["Large payment"],
  "answer_url": "https://oversia.ai/app/decisions/dec_Lm0IXdTZTZ57Oa1"
}
```

**Workflow 2: carry on after the answer**

1. **Oversia Trigger**, event **Ask Answered**.
2. **IF** `{{ $json.answered_by }}` is equal to `yes`, and `{{ $json.kind }}` is equal to `payment`:
   - true: pay the invoice named in `what`
   - false: tell the team it was not approved

After a yes, the trigger returns (shortened):

```json
{
  "id": "dec_Lm0IXdTZTZ57Oa1",
  "answer": "go_ahead",
  "asked_person": true,
  "answered_by": "yes",
  "answered_at": "2027-01-02T06:12:26.167Z",
  "what": "Pay invoice INV-204",
  "amount": 900,
  "currency": "EUR",
  "merchant": "Paper Supplies Ltd",
  "receipt_url": "https://oversia.ai/v/dec_Lm0IXdTZTZ57Oa1"
}
```

Each of these asks starts Workflow 2 once. If you use Oversia for other things too, store the ask `id` next to the invoice in Workflow 1 and match on it.

## Errors

| Message | What to do |
| --- | --- |
| Oversia did not accept this API key | Create a new key in Oversia and update the credential |
| Stop all is on in Oversia | Nothing can go ahead until a person turns it off |

Treat an error as "do not act". If you turn on **Continue On Fail**, check for `error` before the step that spends.

## Resources

- [Oversia API docs](https://oversia.ai/docs)
- [n8n community nodes](https://docs.n8n.io/integrations/community-nodes/)
- Support: support@oversia.ai

## Version history

- **1.0.3**: full instructions. Clearer texts on the key and on Ask Answered. The node works as before.
- **1.0.2**: same node, published from its own public repository.

## Licence

[MIT](LICENSE.md)
