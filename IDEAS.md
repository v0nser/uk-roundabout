# Three ideas

Why these three: "not making effective observations at junctions" is the number
one reason people fail the driving test in Great Britain
([DVSA, April 2024 to March 2025](https://www.gov.uk/government/publications/top-10-reasons-for-failing-the-driving-test/top-10-reasons-for-failing-the-driving-test-in-great-britain)).
DVSA's own examples of that fault include entering a roundabout with a vehicle
approaching from the right, misjudging the speed of an approaching vehicle, and
looking too late. Ideas 1 and 2 train exactly those. Idea 3 connects the app to
the learner's real lessons.

I have not found a driving app that does any of these, but I have not searched
exhaustively.

## 1. "Did you look?" The view turns only when you turn your head

**What it is.** In the driver's-seat view, the picture stops turning by itself.
The phone's front camera follows the learner's head, and the view follows the
head. The app then marks the looking, not the knowledge: did you look right
early enough, did you look again just before moving, did you move your head to
see round the windscreen pillar.

**The problem it solves.** Learners know they must look right. What they lack
is the habit and the timing, and watching a video builds neither. Doing it
does.

**How I would build it.** MediaPipe Face Landmarker runs in the browser and
gives the head's angle about 30 times a second. Nothing leaves the phone. Feed
that angle into the camera instead of the scripted head turn (a small turn of
the head becomes a larger turn of the view, since the screen stays in front of
you). The timeline already knows when the other car is visible and when the
learner moves off, so scoring is a comparison of two timelines.

## 2. "Go or wait?" A trainer for judging gaps

**What it is.** The learner sits at the give-way line. Cars come from the right
at different speeds, with different gaps between them. The learner taps when
they would go. The app records the gaps they take and the safe gaps they let
pass, then replays each decision from above, showing where the other car would
have been. The gaps get harder as the learner gets better.

**The problem it solves.** Judging the speed and distance of an approaching car
is learned only by repetition, and a lesson offers a handful of roundabout
entries an hour. Learners err both ways: they pull out too close, or they wait
too long, which is also marked in the test.

**How I would build it.** The same engine. Replace the single blue car with a
generator that emits cars with random speeds and gaps. For each tap, compute
the time until the next car reaches the point where the paths cross, and
compare it with the time the learner needs to clear that point. Bring back the
gap sizes a learner gets wrong more often.

## 3. Replay my lesson

**What it is.** The learner or the instructor presses record at the start of a
real lesson. Afterwards, every roundabout they drove is replayed in the app on
the 3D model of that same roundabout: their line and speed next to the ideal
one, from above and from the driver's seat, with the instructor's voice notes
pinned to the moment they refer to.

**The problem it solves.** Feedback in a lesson is spoken, in the moment, while
the learner is busy driving. By the evening it is gone. And nobody can show a
learner their own drive from above.

**How I would build it.** A web app that records GPS and motion from the phone.
Match the trace to the roundabout models the app already has. GPS is too coarse
to give the lane by itself, so first extract what it does give reliably: which
road in, which road out, whether the car stopped, entry speed, where braking
began. Then play the trace through the same player that plays the scripted car.
