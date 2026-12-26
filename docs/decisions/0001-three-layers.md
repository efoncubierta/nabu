# 0001: Engine, style and project are separate layers

**Accepted**, 24 December 2026.

**Why.** The same machinery has to serve a blog, talks, material for children and work, and they should not look alike.

**Decision.** The engine knows no style. A style knows the engine, but no project. A project is data and names one style. `packages/engine/src/style.ts` is the contract between the first two, and `nabu test` checks the borders for every style, wherever it lives.

**Weighed.** One engine with themes: simpler, but parts, arrows, projection and slides would all look like one family. Drawing with two very different styles proved the contract.

**What follows.** A look that needs something new extends the contract. The engine never asks which style it is drawing.
