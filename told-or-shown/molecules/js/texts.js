/* Told or shown: every sentence a participant reads, in one place, so the wording can be changed without touching the program.
   Sentences marked PLAN are quoted from DESIGN_AND_PILOT_PLAN v2. Everything else is a first draft written for this site and is yours to change.
   PROPOSED, NOT ADOPTED. The consent text is a placeholder: replace it with the text your ethics board approved. */
(function (root) {
  "use strict";
  var TOS = root.TOS = root.TOS || {};
  var T = {};

  /* Keys. "yes", "member" and "different" share one key; "no", "not a member" and "same" share the other. */
  T.keys = { left: "f", right: "j" };
  T.keyNames = { left: "F", right: "J" };
  T.labels = {
    flash: { left: "same", right: "different" },
    member: { left: "not a member", right: "member" },
    yesno: { left: "no", right: "yes" },
    higher: { left: "join line higher", right: "tick higher" },
    klass: { left: "same class", right: "not the same class" }
  };
  T.go = "Press Space to go on";
  T.goButton = "Go on";

  /* ---------- start ---------- */
  T.minutes = { online: 20, labpilot: 50, main: 63 };            // PLAN (the writer's own estimates)
  T.consentTitle = "Before you start";
  T.consent = function (minutes) {
    return ["<b>[PLACEHOLDER. Replace this whole screen with the consent text your ethics board approved.]</b>",
      "This study takes about " + minutes + " minutes. You will look at line drawings and answer questions about them with the keyboard.",
      "You can stop at any time by closing this window."];
  };
  T.consentButton = "I agree. Start";
  T.chemistryQuestion = "Have you ever taken a course in organic chemistry?";
  T.chemistryYes = "Yes"; T.chemistryNo = "No";
  T.chemistryStop = ["Thank you. This study is for people who have not taken organic chemistry, so it ends here."];
  T.fingers = ["Put your left index finger on the <b>F</b> key and your right index finger on the <b>J</b> key. You will answer with those two keys.",
    "Sit so that your eyes are about 60 cm, an arm's length, from the screen."];
  T.fingersOnline = ["Put your left index finger on the <b>F</b> key and your right index finger on the <b>J</b> key. You will answer with those two keys.",
    "Please do this in one sitting, somewhere quiet, on a computer with a keyboard."];
  T.touchNote = "On this screen you can also answer with the two buttons at the bottom.";
  T.tooSmall = ["This window is too small for the drawings. Please make the browser window as large as you can, then press Space."];

  /* ---------- the flash test ---------- */
  T.threePlaces = ["Every drawing has a hexagon, one line that joins the hexagon to the rest of the drawing, and one short tick on another corner of the hexagon.",
    "The tick can sit in three places. Here is one drawing with its tick in each of them."];
  T.flashHow = function (o) {
    var lines = ["On each trial you will see a dot, then two drawings, one after the other. Each drawing shows for a moment and is then covered by a jumble of lines.",
      o.easier ? "The second drawing is often turned round the hexagon." : "The second drawing is always turned round the hexagon.",
      "<b>Turned copies count as the same. Say different if the tick has moved to another corner, seen from the join.</b>"];     // PLAN
    if (o.knowsMembers) lines.push("<b>It does not matter whether the drawings are members.</b>");                              // PLAN
    lines.push("Press <b>F</b> for same and <b>J</b> for different. Half the trials are the same.");
    lines.push("Keep your eyes on the dot. The middle of the hexagon lands where the dot was.");
    return lines;
  };
  T.practiceIntro = function (n) { return ["First, " + n + " practice trials. They are slow. After each answer you will see both drawings side by side, with the right answer."]; };
  T.practiceSame = "Same: the tick is on the same corner, seen from the join.";
  T.practiceDifferent = "Different: the tick has moved to another corner, seen from the join.";
  T.practiceRight = "Right."; T.practiceWrong = "Wrong.";
  T.staircaseIntro = function (n) { return ["Now " + n + " trials without the answers.", "The drawings get quicker when you are right and slower when you are wrong, so this is meant to stay hard. Nobody gets them all. Just do your best."]; };
  T.flashIntro = function (n, runs, o) {
    var lines = ["Now " + n + " trials" + (runs > 1 ? ", in " + runs + " runs with a rest after each" : "") + ". From here on, the drawings flash for the same length of time on every trial."];
    if (o.dual) lines.push("In each run you will do a second thing at the same time: in some runs you say “ba” out loud, in others you tap your foot. The screen tells you which before each run.");
    return lines;
  };
  T.reminderIntro = function (n) { return ["A reminder of the flash task: " + n + " slow trials with the answer shown."]; };
  T.speakTitle = "This run: say “ba”";
  T.speak = ["Say <b>“ba”</b> out loud about twice a second, in time with the dot below.", "Keep going through the whole run, also while the drawings flash and while you answer.", "Start now. Press Space when you are in the rhythm."];
  T.tapTitle = "This run: tap your foot";
  T.tap = ["Tap <b>one foot</b> about twice a second, in time with the dot below. Stay silent.", "Keep going through the whole run, also while the drawings flash and while you answer.", "Start now. Press Space when you are in the rhythm."];
  T.runDone = function (k, n, dual) { return ["Run " + k + " of " + n + " is done." + (dual === "speak" ? " You can stop saying “ba”." : dual === "tap" ? " You can stop tapping." : ""), k < n ? "Take a short rest." : ""]; };
  T.micTitle = "A check of the microphone";
  T.micAsk = ["In some runs you will say “ba” out loud. The computer listens only to how loud the room is, so that it can tell whether you kept going. It does not keep any sound.", "When the browser asks, please allow the microphone."];
  T.micQuiet = ["Stay quiet for a moment…"];
  T.micSpeak = ["Now say “ba, ba, ba” at your normal voice…"];
  T.micOk = ["The microphone works."];
  T.micNone = ["The microphone could not be used. The study goes on without it."];

  /* ---------- after flash test 1: what each group is told ---------- */
  T.rule = {     // PLAN
    next: "Members have a hexagon with a short tick on the corner right next to where the hexagon joins the rest of the drawing.",
    opposite: "Members have a hexagon with a short tick on the corner straight across from where the hexagon joins the rest of the drawing."
  };
  T.hint = "What matters is where the short tick sits on the hexagon.";      // PLAN
  T.toldIntro = ["Later in this session you will sort drawings into members and non-members of a class.", "Here is the rule for the class. Read it carefully. It is shown only once."];
  T.shownIntro = ["Later in this session you will sort drawings into members and non-members of a class.", "You will not be told the rule. You will find it from “right” or “wrong” after each answer."];
  T.controlIntro = { v2: ["Later in this session you will answer a yes-or-no question about each drawing.", "You will use the same two keys: <b>J</b> for yes and <b>F</b> for no."],
    v1: ["Later in this session you will answer a question about each drawing: which is higher on the screen, the tick or the join line?", "You will use the same two keys: <b>J</b> if the tick is higher and <b>F</b> if the join line is higher."] };
  T.flashAgain = ["First, the flash task again."];

  /* ---------- learning ---------- */
  T.learnMember = function (n, restEvery) {
    return ["Now the sorting. You will see one drawing at a time. Is it a member or not?", "Press <b>J</b> for member and <b>F</b> for not a member. About one drawing in three is a member.",      // "one in three, and learners are told so" is PLAN
      "After each answer you will see “right” or “wrong”. You have 6 seconds for each drawing.", "There are " + n + " drawings, with a rest after every " + restEvery + "."];
  };
  T.learnShownExtra = ["You have not been told the rule. Use “right” and “wrong” to find it."];
  T.learnOnlineNoHint = function (n, restEvery) {
    return ["You will see line drawings, one at a time. Some are members of a class and the others are not. Your job is to find out what makes a drawing a member.",
      "Press <b>J</b> for member and <b>F</b> for not a member. About one drawing in three is a member.", "After each answer you will see “right” or “wrong”. At first you can only guess. You have 6 seconds for each drawing.",
      "There are " + n + " drawings, with a rest after every " + restEvery + "."];
  };
  T.learnOnlineHint = function (n, restEvery) {
    return ["Some drawings are members of a class and the others are not. Your job is to find out what makes a drawing a member.", "<b>" + T.hint + "</b>",
      "Press <b>J</b> for member and <b>F</b> for not a member. About one drawing in three is a member.", "After each answer you will see “right” or “wrong”. At first you can only guess. You have 6 seconds for each drawing.",
      "There are " + n + " drawings, with a rest after every " + restEvery + "."];
  };
  T.controlBlock = {     // PLAN
    1: "Say yes if the tick is right next to where the hexagon joins the rest.",
    2: "Say yes if the tick is one corner further from where the hexagon joins the rest.",
    3: "Say yes if the tick is straight across from where the hexagon joins the rest."
  };
  T.learnControlV2 = function (n, perBlock) { return ["Now the yes-or-no question. You will see one drawing at a time.", "The question changes " + (perBlock > 1 ? "every " + perBlock + " drawings" : "after every drawing") + ", and the screen tells you each time. About one drawing in three is a yes.",
    "Press <b>J</b> for yes and <b>F</b> for no. After each answer you will see “right” or “wrong”. You have 6 seconds for each drawing.", "There are " + n + " drawings."]; };
  T.controlBlockTitle = function (k, n) { return "Question for drawings in part " + k + " of " + n; };
  T.learnControlV1 = function (n, restEvery) { return ["Now the question about each drawing. You will see one drawing at a time.", "<b>Which is higher on the screen, the tick or the join line?</b>",
    "Press <b>J</b> if the tick is higher and <b>F</b> if the join line is higher. After each answer you will see “right” or “wrong”. You have 6 seconds for each drawing.", "There are " + n + " drawings, with a rest after every " + restEvery + "."]; };
  T.right = "right"; T.wrong = "wrong"; T.slow = "too slow";
  T.rest = function (done, total) { return [done + " of " + total + " done. Take a short rest."]; };

  /* ---------- sorting tests ---------- */
  T.controlRuleIntro = ["For the next part you need a rule. Some drawings are members of a class and the others are not. Here is the rule. Read it carefully. It is shown only once."];
  T.glance = function (n) { return ["Now each drawing flashes once, after a dot. Is it a member or not?", "Press <b>J</b> for member and <b>F</b> for not a member. There is no “right” or “wrong” this time.", "There are " + n + " drawings."]; };
  T.sets = function (n) { return ["Each drawing now stays on the screen until you answer. Is it a member or not?", "Press <b>J</b> for member and <b>F</b> for not a member. There is no “right” or “wrong” this time. Take the time you need.", "There are " + n + " drawings."]; };
  T.klass = function (n, runs, o) {
    var lines = ["A different question now. Two drawings flash as before.", "<b>Same class or not?</b> Same class means both are members, or both are not.",      // PLAN
      "Press <b>F</b> for same class and <b>J</b> for not the same class.", "There are " + n + " trials" + (runs > 1 ? " in " + runs + " runs" : "") + "."];
    if (o.dual) lines.push("As before, you say “ba” in some runs and tap your foot in others.");
    return lines;
  };

  /* ---------- questions ---------- */
  T.qMember = "What makes a drawing a member?";                               // PLAN
  T.qMemberOnline = "In one sentence, what makes a drawing a member?";        // PLAN
  T.qKept = "What did you keep in mind from the first drawing?";              // PLAN
  T.qHelp = "Write your answer in the box, then press the button.";
  T.qButton = "Done";

  /* ---------- end ---------- */
  T.endTitle = "That is the end. Thank you.";
  T.notSettled = ["Thank you. That is all we need from you today.", "You will be paid as agreed."];
  T.saving = "Saving your answers…";
  T.closeNow = "You can close this window now.";
  T.tellExperimenter = "Please tell the experimenter that you have finished.";
  T.stopped = "The session was stopped.";

  TOS.text = T;
})(typeof window !== "undefined" ? window : globalThis);
