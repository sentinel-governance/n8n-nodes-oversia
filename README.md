# n8n-nodes-oversia

Your AI can spend and sign for you. Oversia makes it ask you first.

This n8n community node adds:

- **Oversia** (action, also usable as an AI Agent tool): *Ask Before Acting* returns `go_ahead` inside your rules, or `wait` while the person is asked on their phone. Optionally waits up to 15 minutes for the answer. *Get an Ask* checks the answer later.
- **Oversia Trigger** (polling): starts a workflow when an ask is waiting, or when the person says yes or no.

There is no approve operation: answers only happen in Oversia, on the person's phone.

## Credentials

Create an API key in Oversia (Settings, API keys) and paste it into the **Oversia API** credential. A full key is needed for the trigger; an "ask only" key is enough for Ask Before Acting.

## Example

Invoice arrives → **Oversia: Ask Before Acting** (what: "Pay invoice {{number}}", amount, supplier) → IF `answer` = `go_ahead` → pay. For `wait`, use **Oversia Trigger: Ask Answered** and continue when `answered_by` = `yes`.

Docs: https://oversia.ai/docs · Support: support@oversia.ai · MIT licence
