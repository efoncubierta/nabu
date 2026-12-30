**Figures of the set `maths`**

- `fraction`: `{ "id": "f", "kind": "figure", "figure": "fraction", "with": { "parts": 8, "taken": 3 } }`. `parts`, `taken`, and `as`: `bar`, `circle` or `square`. `"wholes": 2` is for more than one whole, such as 7 of 4. `"compare": [{ "parts": 4, "taken": 3 }, { "parts": 8, "taken": 6 }]`, in place of parts and taken, puts them one below the other. `"write": true` writes the fraction beside it. Up to 24 parts, or 100 in a square.
  - It goes in whole steps. If two sliders move it, write `"taken": "min(t, p)"`, so that nobody takes more than there are. With `"grab": "f"`, viewers take hold of where the colour ends. Where some are compared, it is `"grab": "f.row2"`.
  - Its pieces are `f.part1`, `f.part2` and `f.value`, or `f.row2.part1`. To keep the written fraction for later: `"show": ["f"], "hide": ["f.value"]`, and then `"show": ["f.value"]`.
  - `"tells": "look"` says how many parts there are and how many have colour, and `"value"` says the fraction too.
