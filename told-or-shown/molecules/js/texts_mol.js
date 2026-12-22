/* Told or shown on real molecules: every sentence a participant reads that differs from the made-up-drawings version. Loaded after texts.js.
   First drafts written for this site, yours to change. PROPOSED, NOT ADOPTED. The consent text is a placeholder.
   Two things here are open decisions of the study, not of the site:
     T.rule has two wordings for the Told group, "chemist" (the definition a chemist would give) and "drawing" (what it looks like on the page). The set-up page chooses.
     Nothing before the rule teaches how to read the drawings: the picture of the three versions speaks only of lines, letters and "the group with the O". */
(function (root) {
  "use strict";
  var T = root.TOS.text;

  T.labels.side = { left: "O end on the left", right: "O end on the right" };
  T.tube = {      // what is written on the two tubes of a board
    member: { left: "not members", right: "members" },
    yesno: { left: "all others", right: "fits the rule" },
    side: { left: "O end on the left", right: "O end on the right" }
  };
  T.minutes = { online: 20, labpilot: 50, main: 60 };
  T.consent = function (minutes) {
    return ["<b>[PLACEHOLDER. Replace this whole screen with the consent text your ethics board approved.]</b>",
      "This study takes about " + minutes + " minutes. You will look at drawings of molecules and answer questions about them with the keyboard and the mouse.",
      "You can stop at any time by closing this window."];
  };
  T.fingers = ["Put your left index finger on the <b>F</b> key and your right index finger on the <b>J</b> key. You will answer with those two keys. In one part you will also use the mouse.",
    "Sit so that your eyes are about 60 cm, an arm's length, from the screen."];
  T.fingersOnline = ["You will use the mouse, and the <b>F</b> and <b>J</b> keys.", "Please do this in one sitting, somewhere quiet, on a computer with a keyboard and a large window."];

  /* ---------- the flash test ---------- */
  T.threePlaces = ["Every drawing is made of lines and a few letters. One end of the drawing carries a small group with the letter O.",
    "That group comes in three versions. Here is one drawing with each of them. Everything else in the three drawings is the same."];
  T.flashHow = function (o) {
    var lines = ["On each trial you will see a dot, then two drawings, one after the other. Each drawing shows for a moment and is then covered by a jumble of lines and letters.",
      o.easier ? "The second drawing is often turned. The letters stay upright." : "The second drawing is always turned. The letters stay upright.",
      "<b>Turned copies count as the same. Say different if the group with the O has changed to another version.</b>"];
    if (o.knowsMembers) lines.push("<b>It does not matter whether the drawings are members.</b>");
    lines.push("Press <b>F</b> for same and <b>J</b> for different. Half the trials are the same.");
    lines.push("Keep your eyes on the dot. The group with the O lands where the dot was.");
    return lines;
  };
  T.practiceSame = "Same: the group with the O is the same version.";
  T.practiceDifferent = "Different: the group with the O has changed version.";

  /* ---------- after flash test 1: what each group is told ---------- */
  T.rule = {
    chemist: {
      alcohol: "Members are alcohols. In an alcohol, an oxygen atom that carries a hydrogen atom (an O–H) sits on a carbon atom that has no double bond to an oxygen atom.",
      acid: "Members are carboxylic acids. In a carboxylic acid, one carbon atom has a double bond to an oxygen atom and a single bond to a second oxygen atom that carries a hydrogen atom (an O–H)."
    },
    drawing: {
      alcohol: "Members have an OH (also written HO) on a corner that carries no O on a double line.",
      acid: "Members have one corner that carries both an O on a double line and an OH (also written HO)."
    }
  };
  T.controlBlock = {     // Control, plan v2: the rule given for one board. 1 alcohol, 2 aldehyde, 3 acid
    chemist: {
      1: "Right tube: every alcohol. An oxygen atom that carries a hydrogen atom (an O–H) sits on a carbon atom that has no double bond to an oxygen atom.",
      2: "Right tube: every aldehyde. A carbon atom has a double bond to an oxygen atom and carries no O–H.",
      3: "Right tube: every carboxylic acid. One carbon atom has a double bond to an oxygen atom and a single bond to an oxygen atom that carries a hydrogen atom (an O–H)."
    },
    drawing: {
      1: "Right tube: every molecule with an OH (also written HO) on a corner that carries no O on a double line.",
      2: "Right tube: every molecule with an O on a double line on a corner that carries no OH.",
      3: "Right tube: every molecule with one corner that carries both an O on a double line and an OH (also written HO)."
    }
  };
  T.hint = "What matters is the group with the O at one end of the molecule.";
  T.toldIntro = ["Later in this session you will sort molecules into members and non-members of a class.", "Here is the rule for the class. Read it carefully. It is shown only once."];
  T.shownIntro = ["Later in this session you will sort molecules into members and non-members of a class.", "You will not be told the rule. You will find it from “accepted” or “rejected” after each move."];
  T.controlIntro = { v2: ["Later in this session you will sort molecules by a rule that the screen gives you. The rule changes from board to board."],
    v1: ["Later in this session you will sort molecules by where their end with the O is: on the left or on the right of the molecule."] };

  /* ---------- learning: boards ---------- */
  var HOW = "Drag a molecule into a tube with the mouse. Or click it, then press <b>F</b> for the left tube or <b>J</b> for the right tube, or click the tube. Take the molecules in any order.";
  var VERDICT = "A move is <b>accepted</b> if the molecule belongs in that tube and <b>rejected</b> if it does not. A rejected molecule goes back on the board, and you move it again.";
  function count(n) { return "There " + (n === 1 ? "is 1 board" : "are " + n + " boards") + ", with a rest after each."; }
  T.boardMember = function (n, members) {
    return ["Now the sorting. Each board shows 12 molecules. <b>Members go in the right tube. All others go in the left tube.</b>", HOW, VERDICT, "On each board, " + members + " of the 12 molecules are members.", count(n)];
  };
  T.boardShownExtra = ["You have not been told the rule. Use “accepted” and “rejected” to find it."];
  T.boardOnlineNoHint = function (n, members) {
    return ["Each board shows 12 molecules. Some are members of a class and the others are not. Your job is to find out what makes a molecule a member.",
      "<b>Members go in the right tube. All others go in the left tube.</b> " + HOW, VERDICT + " At first you can only guess.", "On each board, " + members + " of the 12 molecules are members.", count(n)];
  };
  T.boardOnlineHint = function (n, members) { var l = T.boardOnlineNoHint(n, members); l.splice(1, 0, "<b>" + T.hint + "</b>"); return l; };
  T.boardControlV2 = function (n) {
    return ["Now the sorting. Each board shows 12 molecules. The screen gives you a rule for each board. <b>Molecules that fit the rule go in the right tube. All others go in the left tube.</b>", HOW, VERDICT,
      "On each board, 4 of the 12 molecules fit the rule.", count(n)];
  };
  T.controlBoardTitle = function (k, n) { return "The rule for board " + k + " of " + n; };
  T.boardControlV1 = function (n) {
    return ["Now the sorting. Each board shows 12 molecules. <b>Where is the end with the O: on the left or on the right of its molecule?</b> Left: the left tube. Right: the right tube.", HOW, VERDICT, count(n)];
  };
  T.boardTop = function (k, n) { return "Board " + k + " of " + n; };
  T.boardDone = function (k, n) { return ["Board " + k + " of " + n + " is done.", k < n ? "Take a short rest." : ""]; };
  T.accepted = "accepted"; T.rejected = "rejected";
  T.boardSmall = "This window is small for a board. A larger window makes the molecules easier to read.";
  T.boardKeys = "Drag a molecule to a tube. Or click it, then press F (left) or J (right), or click a tube.";

  /* ---------- sorting tests ---------- */
  T.controlRuleIntro = ["For the next part you need a rule. Some molecules are members of a class and the others are not. Here is the rule. Read it carefully. It is shown only once."];
  T.glance = function (n) { return ["Now each drawing flashes once, after a dot. Is it a member or not?", "Press <b>J</b> for member and <b>F</b> for not a member. There is no “accepted” or “rejected” this time.", "There are " + n + " drawings."]; };
  T.sets = function (n) { return ["Each drawing now stays on the screen until you answer. Is it a member or not?", "Press <b>J</b> for member and <b>F</b> for not a member. There is no “accepted” or “rejected” this time. Take the time you need.", "Some drawings show a kind of group you have not seen before. Use your rule on them too.", "There are " + n + " drawings."]; };

  /* ---------- questions ---------- */
  T.qMember = "What makes a molecule a member?";
  T.qMemberOnline = "In one sentence, what makes a molecule a member?";
})(typeof window !== "undefined" ? window : globalThis);
