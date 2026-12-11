# Selection tariff reference

The nine accepted selection chains have $0.091896000 of known token usage valued at the public Groq tariff checked on 2026-11-23. A separate $0.020889600 capacity reserve covers the one saved HTTP400 without usage, giving $0.112785600 including that reserve. These are calculated reference values, not historical provider bills or guaranteed future charges. Actual missing billed amounts remain unknown in the observed-cost ledger.

The model is `openai/gpt-oss-120b`. Input is valued at $0.15 and output at $0.60 per million tokens; cache and account discounts are not assumed. Sources: [model documentation](https://console.groq.com/docs/model/openai/gpt-oss-120b), [model catalogue](https://console.groq.com/docs/models). Sixteen saved OpenRouter free-model responses explicitly report zero cost. The missing-usage reserve uses the model's 131,072-token context capacity and the original request's 2,048-token completion cap; it does not assert that those tokens were processed.

`selection-reference-costs.ts` verifies the accepted audit hash and every referenced response hash. The missing-usage completion cap is additionally bound to the response's request checksum before use. Integer nanodollars avoid floating-point rounding. The generated per-source report is `prototype/outputs/costs/selection-reference-costs.json`, with tariff provenance in `groq-tariff-reference.json`. Historical qualification/discarded experiments remain in their separate history inventory and are outside this accepted-chain valuation.

Validation: strict TypeScript checking, six targeted tests and full nine-source immutable report replay passed. This accounting makes no provider requests and uploads no media.
