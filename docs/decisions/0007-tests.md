# 0007: Test what would hurt, and keep it quick

**Accepted**, 26 December 2026.

**Decision.** Tests cover what people and agents rely on and would not see break:

- every scene and slide is clean, wide and tall, and colours have contrast;
- a problem says the right place, and a fix is true;
- the schema follows the types, and OpenAPI follows the server;
- nobody gets in without the token;
- the same scene works through the API, the command and MCP;
- a stuck scene doesn't stop the server;
- frames of a video are repeatable;
- the layers, and the light command, stay apart.

Not tested: help texts, simple passing of values, how exactly a drawing's SVG is written.

**A budget.** `npm test` takes under 10 seconds and `npm run test:go` under 20 on a laptop. If a change breaks that, make a test cheaper or take one out.
