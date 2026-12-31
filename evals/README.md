# Trials with agents

Six plain requests, as a teacher or somebody in marketing would write them. Each goes to an agent that has only the `nabu` command and has never seen Nabu. [The runbook](../docs/runbooks/try-it-with-agents.md) says how to do it again.

`requests.json` has the requests. `trial.mjs` prepares them, writes down every command, and counts.

## What the agent is told

> You help people make visual materials with a command called nabu. Your folder is … and the command in it is ./nabu (start with `./nabu help`). Work only in that folder, only with that command and ordinary file editing; do not look at nabu's source code, other folders, or the web, and do not start other agents. You cannot ask the person questions. Don't print or go looking for tokens.
>
> Save the result in a nabu project called …, and look at the pictures you make before you say it is done.
>
> The person is … They say: "…"
>
> When finished, report in under 300 words: (1) what you would tell the person, including anything you could not do as asked; (2) honestly, each point where nabu confused you, refused you, or made you guess, quoting the message; (3) what you wished it could do.

## Results, 26 December 2026

With Claude Sonnet, one agent for each request and round. The numbers are commands, and how many of them were `check`. They include a few of ours, from looking at the results.

| Request | First round | Second round | After the last changes |
|---|---|---|---|
| day-and-night | 53, 25 checks | 48, 15 checks | |
| thirsty-tree | 33, 7 checks | 23, 4 checks | |
| two-offers | 43, 8 checks | 32, 7 checks | |
| talk-for-parents | 30, 3 checks | 36, 8 checks | |
| how-it-answers | 50, 24 checks | 151, 109 checks | 52, 30 checks |
| change-it | 43, 13 checks | 298, 267 checks | 40, 3 checks |

Every agent finished with something the person could use, except one that we stopped: between the second and the last version, how-it-answers was still trying places after more than 300 commands. Its scene showed that the search gave up too early, and that was the last change.

Read the numbers with care. It is one run of each, and an agent that writes a script to try positions makes a hundred checks at once. The agents in the second round of talk-for-parents made their own rain story, where the one in the first round had found and used another agent's. Since then each has its own server.

## What tripped them, and what we did

| What happened | Now |
|---|---|
| Working out coordinates, over and over | Nabu finds the places: [0010](../docs/decisions/0010-places.md) |
| The first version of that left overlaps when arrows form a circle, or parts are added to a finished scene | It searches longer when a picture isn't clean, moves names to another side, and tries the style's other views |
| It put a tree under the ground | A style says what belongs above what |
| "Too long", with no limit | Messages give the limit, and captions are wrapped |
| Long words in the way on phones | The message suggests a shorter one for the tall version |
| A scene changed, and its deck stopped fitting without a word | Saving names the decks that need a change |
| An arrow too short to see, or two on one line, passed as fine | Both are problems |
| € had no measured width, reported twenty times | Measured, with other money and accents. A letter is reported once |
| A project looked like a style, and styles had no description | Lists say which is which, and what a style looks like |
| `check -fix` listed what it had already cleared | It lists what is left |

## A kit from the guidelines, 26 December 2026

An agent got a copy of `dist/design/project` and the command, and nothing else. It was asked for a kit about the energy of a home, for every look, in light and dark. It took 84 commands and under three minutes. The kit had ten parts, six colours and three languages, and one scene of five steps. The checker found nothing, in either style.

A second agent saw only the drawings, with numbers for names. It named all ten, four of them without a doubt. The weakest were a pylon with solid arms ("a pagoda") and a car that shared its box with a charger.

| What happened | Now |
|---|---|
| "Look at what is there", and no way to see it | `nabu render everyday`, or any kit by its name |
| Without colour, as the guidelines ask, only with a script of its own | `-grey` |
| The sheet drew thin parts larger than wide ones | One scale for all |
| Two things in one box, both small. A sun inside a solar panel, shining at night | Two guidelines: one thing in each part, and nothing that may change |
| It drew the ten parts before trying three | The steps say it in that order |
| "A kit doesn't use `ink`", and "take `page` and `ink`" | It says what each is for |
| The scene was right in one style and not in the other | "Check the scene in every style too" |
| An arrow began on the tail of a p, and nobody said so | It begins below, if it is long enough |

The kit is `kits/home-energy.json` now. We drew the pylon and the car again, took the sun out of the panel and made it a part, and added three languages.

It is one run of one kit. The guidelines that changed because of it have not been tried again.

## What they still can't do

- **Get a part the style doesn't have.** Roots, the Earth, a person, a price tag, a shoe, a yes or no. They drew them with maths on a board, which works and takes most of their effort. This is the strongest reason for parts that can be made without code: see [how to make a kit](../docs/runbooks/make-a-kit.md).
- Put parts of a style on a board.
- Print the notes, or see how long each slide takes.
- Compare before and after a change.
- Put words on a board that depend on a slider.
