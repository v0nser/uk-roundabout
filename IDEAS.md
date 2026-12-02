# Three ideas

I have not found a driving app that does any of these, but I have not searched
exhaustively.

## 1. "Did you look?" The view turns only when you turn your head

**What it is.** In the driver's-seat view, the picture stops turning by itself.
The phone's front camera follows the learner's head, and the view follows the
head. The app then marks the looking, not the knowledge: did you look right
early enough, did you look again just before moving, did you move your head to
see round the windscreen pillar.

**The problem it solves.** Not looking properly at junctions is the most common
reason for failing the UK driving test (DVSA's published list). Learners know
the rule. What they lack is the habit, and watching a video does not build a
habit. Doing it does.

**How I would build it.** MediaPipe Face Landmarker runs in the browser and
gives the head's angle about 30 times a second. Nothing leaves the phone. Feed
that angle into the camera's yaw instead of the scripted head turn (a small
turn of the head becomes a larger turn of the view, since the screen is in
front of you). The timeline already knows when the other car is visible and
when the learner moves off, so scoring is a comparison of two timelines.

## 2. "Go or wait?" A trainer for judging gaps

**What it is.** The learner sits at the give-way line. Cars come from the right
at different speeds, with different gaps between them. The learner taps when
they would go. The app records the gaps they take and the safe gaps they let
pass, then replays each decision from above, showing where the other car would
have been. The gaps get harder as the learner gets better.

**The problem it solves.** Judging the speed and distance of an approaching car
is learned only by repetition, and a lesson offers a handful of roundabout
entries an hour. Learners err both ways: they pull out too close, or they wait
too long, which is also a fault in the test.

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
