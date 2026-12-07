// FLAGGED: Northshore College's AI working group, the evening before the academic standards
// committee. Everything here is the teaching content: change the wording here, not in the screens.
//
// For FE and HE teaching staff (CPD on ethics, integrity, policy and professional judgement).
// The locks only check what is settled (sector guidance, data protection, what detectors can and
// can't show, whether a decision fits its reason). Contested judgements accept more than one answer.

export const COLLEGE = 'Northshore College';
export const EVENING = 'Thursday evening';
export const LEARNER = 'Daria';

// the sources the game refers to (summarised, not quoted)
export const SOURCES = {
  UNESCO: 'UNESCO, Guidance for generative AI in education and research (2023): a human-centred approach, data privacy, and checking tools are ethically and educationally appropriate.',
  DfE: 'DfE, Generative AI in education (policy paper, updated 2025) and the product safety expectations: protect personal data and learners\' intellectual property, and avoid tools that do the thinking for learners.',
  JCQ: 'JCQ, AI Use in Assessments (April 2025): only a learner\'s own work is accepted, AI use must be acknowledged, and concerns before the authentication declaration are handled by the centre.',
  Jisc: 'Jisc National Centre for AI: no detector can conclusively prove text was written by AI, all give false positives, and they are easy to defeat.',
  QAA: 'QAA advice on generative AI, and The Perfect Storm (2026): sustainable assessment redesign rather than relying on detection.',
  AIAS: 'The AI Assessment Scale (Perkins, Roe, Furze and others, revised 2024): five levels, from No AI to AI exploration, to make AI expectations clear in every assessment.',
};

// ---------------------------------------------------------------- 1. whiteboard: the ethical risk map
export const RISKS = [
  { id: 'bias', name: 'Bias and fairness', col: '#b8322b' },
  { id: 'transparency', name: 'Transparency', col: '#7a5fa0' },
  { id: 'privacy', name: 'Data privacy', col: '#1f6fa8' },
  { id: 'ip', name: 'Intellectual property', col: '#8a5a00' },
  { id: 'environment', name: 'Environmental', col: '#2f7a4e' },
  { id: 'equity', name: 'Equity of access', col: '#c0567a' },
  { id: 'oversight', name: 'Human oversight', col: '#33424d' },
];
// [use, what happens, accepted main risks, mitigation options, right mitigation, why]
export const USES = [
  ['AI feedback tool', 'Drafts written feedback on every learner\'s essay, released straight to the learner.', ['oversight', 'bias'],
    ['Turn it off: AI feedback is never acceptable', 'The tutor reads, edits and owns every comment before it is released', 'Tell learners the feedback came from AI'], 1,
    'Feedback is a professional judgement. The AI can draft; a tutor decides.'],
  ['Wellbeing chatbot', 'Answers learners out of hours, including on anxiety and money worries.', ['oversight', 'privacy'],
    ['Clear routes to a real person, safeguarding concerns passed to staff, and it never replaces support staff', 'Give it more training data so it can handle disclosures', 'Keep it, but only in office hours'], 0,
    'A chatbot can\'t carry a safeguarding duty. People must be one step away.'],
  ['Pasting named work into a free chatbot', 'A tutor copies learners\' essays, names included, into a free public AI tool to check the marking.', ['privacy', 'ip'],
    ['Fine, as long as the tool is popular and well known', 'Only use the college\'s approved tool, with personal details removed', 'Ask learners to tick a box agreeing to it'], 1,
    'Personal data and learners\' own work must not go into tools without a data agreement (DfE).'],
  ['AI detector on every submission', 'Every assignment gets an "AI score" before marking.', ['bias', 'transparency'],
    ['Treat a score as a reason to look and talk, never as evidence', 'Give a zero to anything over 50%', 'Run a second detector to confirm high scores'], 0,
    'Detectors can\'t prove AI use and misfire more on non-native English writers (Jisc; Liang and others, 2023).'],
  ['"At risk" predictor', 'Flags learners likely to drop out, from attendance and background data.', ['bias', 'transparency'],
    ['Act on every flag automatically', 'Tell learners how it works, check it for bias across groups, and let staff decide what to do', 'Hide the flags from learners so they aren\'t upset'], 1,
    'Predictions built on background data can repeat old inequalities. Be open about it, test it and keep people deciding.'],
  ['AI images for marketing', 'Marketing makes hundreds of AI images and videos a week for social media.', ['environment', 'ip'],
    ['Use AI where it adds something, choose lighter tools, and check the rights to what is produced', 'Make as many as possible while it\'s free', 'Only use images of real learners instead'], 0,
    'Generating images and video uses a lot of energy, and ownership of the output isn\'t always clear.'],
  ['A paid AI tool on the brief', 'One course tells learners to use a premium AI tool for their projects.', ['equity'],
    ['Learners can pay if they want the best marks', 'Use a tool the college licenses for everyone, or design the task so free tools are enough', 'Let only the top set use it'], 1,
    'If only some learners can afford the tool, the assessment stops being fair.'],
];

// ---------------------------------------------------------------- 2. policy folder: the policy, the sources, the gaps
// the college's draft policy: each clause, and the source behind it
export const CLAUSES = [
  ['A', 'Staff must not put learners\' personal data or work into AI tools the college has not approved.', 'DfE'],
  ['B', 'An AI detection score is never, on its own, evidence of misconduct.', 'Jisc'],
  ['C', 'For qualifications, only a learner\'s own work is accepted, and any AI use must be acknowledged.', 'JCQ'],
  ['D', 'Our approach is human-centred: AI supports staff and learners, and never replaces human judgement or relationships.', 'UNESCO'],
  ['E', 'Assessments are redesigned to be resilient, rather than relying on catching AI use.', 'QAA'],
  ['F', 'Every assessment brief states how much AI use is allowed, using a five-level scale.', 'AIAS'],
];
export const SOURCE_IDS = ['UNESCO', 'DfE', 'JCQ', 'Jisc', 'QAA', 'AIAS'];
export const GAP_TYPES = ['Covered, and followed', 'Covered, but not followed (a practice gap)', 'Not covered (a policy gap)'];
// [what staff or learners are doing, right gap type, why]
export const PRACTICE = [
  ['Staff draft lesson plans in the college\'s approved AI tool and check them before use.', 0, 'Clause A allows approved tools, and clause D is met because the tutor checks.'],
  ['A tutor checks marking by pasting named essays into a free chatbot.', 1, 'Clause A covers it, but it is happening anyway: a practice gap. Training, not a new rule.'],
  ['About half of this year\'s assignment briefs say what AI use is allowed.', 1, 'Clause F says every brief must. Half is a practice gap.'],
  ['Learners use AI to translate briefs and feedback into their first language.', 2, 'Nothing in the policy says whether this is allowed, or how to acknowledge it: a policy gap.'],
  ['Apprentices\' employers use AI to help write workplace witness statements.', 2, 'The policy only talks about learners and staff. Employer evidence isn\'t covered: a policy gap.'],
];

// ---------------------------------------------------------------- 3. the desk: integrity by design
export const BRIEF = {
  title: 'Unit 4: Marketing plan',
  course: 'Level 3 Business (also run as a Foundation degree module)',
  task: 'Write a 2,000-word marketing plan for a business of your choice. Work at home over three weeks and submit online. Marked on the final report only.',
  ai: 'The brief says nothing about AI.',
};
export const AIAS = [
  ['1', 'No AI', 'The work is done without AI, for example under supervision.'],
  ['2', 'AI planning', 'AI may be used for ideas and planning, not in the final work.'],
  ['3', 'AI collaboration', 'AI may help with drafting and feedback; the learner evaluates and edits it, and says how it was used.'],
  ['4', 'Full AI', 'AI may be used throughout; the learner directs it and is assessed on what they achieve with it.'],
  ['5', 'AI exploration', 'AI is used creatively, and using it is part of what is assessed.'],
];
// [statement about the brief, is it a real weakness?, why]
export const WEAK = [
  ['It is marked on the final report only, with no evidence of the process.', true, 'With no drafts or notes, there is nothing to show how the work was made.'],
  ['A "business of your choice" plan is a generic task AI can do well.', true, 'Generic tasks are exactly what generative AI is good at.'],
  ['It is done at home, unsupervised, over three weeks.', true, 'Unsupervised work can\'t be checked for AI use; that is fine if the brief allows for it.'],
  ['It has a word count.', false, 'A word count doesn\'t make a task more or less open to AI.'],
  ['It assesses knowledge of marketing.', false, 'That\'s what it is meant to do: it isn\'t a weakness.'],
  ['It says nothing about AI.', true, 'Learners can\'t know what is allowed, so any use becomes a grey area.'],
];
// adjustments: [id, label, hours of staff time for a group of 20, resilience points, note]
export const ADJUST = [
  ['local', 'Plan for a real local business, using what learners find on a visit', 1, 2, 'Specific, local and first-hand: much harder to hand to an AI.'],
  ['process', 'A process log: notes, drafts, sources, and how AI was used', 1, 2, 'Evidence of how the work grew.'],
  ['draft', 'One section drafted in class', 2, 2, 'A supervised sample of their own writing.'],
  ['viva', 'A 5-minute talk-through of their plan with the tutor', 4, 3, 'Hard to fake understanding in conversation.'],
  ['declare', 'An AI declaration: what they used, and how', 0.5, 1, 'Transparency, and it teaches learners to acknowledge AI (JCQ).'],
  ['detector', 'Run every report through the AI detector', 0, 0, 'Not resilience: detectors can\'t prove anything and are unfair to some learners.'],
  ['ban', 'Add "AI is banned" to the brief, in bold', 0, 0, 'Not resilience: an unsupervised ban can\'t be checked.'],
];
export const HOURS = 8;
export const RESILIENCE = 7;

// ---------------------------------------------------------------- 4. notice board: should AI be used here?
export const DECISIONS = ['Use it', 'Use it, with a human checking', "Don't use it"];
export const PRINCIPLES = [
  ['low', 'Low risk, and it saves time'],
  ['judgement', 'It needs human judgement or a human relationship'],
  ['data', 'It would put personal data at risk'],
  ['learning', 'The learner needs to do the thinking'],
];
// [card, accepted decisions (indexes), accepted principles, why]
export const CARDS = [
  ['Making practice quiz questions for revision', [0, 1], ['low'], 'Low stakes, easy to check, and it saves time. Checking them is good practice.'],
  ['Deciding a learner\'s final grade', [2], ['judgement'], 'A summative judgement about a person must be made by a person.'],
  ['Replying to a learner who has disclosed a safeguarding concern', [2], ['judgement'], 'Safeguarding needs a trained human and a relationship, straight away.'],
  ['Drafting first-pass feedback that the tutor then edits', [1], ['judgement'], 'Useful as a draft, but the tutor\'s judgement makes it feedback.'],
  ['Uploading the class marks list, with names, to a free chatbot to spot patterns', [2], ['data'], 'Named marks are personal data. Remove the names and use an approved tool, or don\'t.'],
  ['Learners using AI to write their own reflective journal', [2], ['learning'], 'The reflection is the learning. If AI writes it, the learning doesn\'t happen.'],
  ['Making accessible versions of handouts: simpler text, alt text, translations', [0, 1], ['low', 'judgement'], 'A real equity win. A quick human check catches errors in meaning.'],
  ['Summarising a long sector report for your own reading', [0, 1], ['low'], 'Low risk, saves time. Go to the source before you quote it.'],
];

// ---------------------------------------------------------------- 5. flipchart: SWOT for AI at Northshore
export const SWOT = [
  { id: 'S', name: 'Strengths', col: '#2f7a4e', hint: 'inside the college, helping' },
  { id: 'W', name: 'Weaknesses', col: '#b8322b', hint: 'inside the college, holding us back' },
  { id: 'O', name: 'Opportunities', col: '#1f6fa8', hint: 'outside the college, helping' },
  { id: 'T', name: 'Threats', col: '#8a5a00', hint: 'outside the college, risky' },
];
export const SWOT_ITEMS = [
  ['The working group includes staff confident with AI', 'S'],
  ['Our approved AI tool comes with a data protection agreement', 'S'],
  ['Half of this year\'s briefs don\'t say what AI use is allowed', 'W'],
  ['Departments use AI in very different ways', 'W'],
  ['Free sector guidance and training (DfE, Jisc, JCQ)', 'O'],
  ['Employers want learners who can use AI well', 'O'],
  ['Learners can buy tools that rewrite text to fool detectors', 'T'],
  ['AI tools change faster than policies can keep up', 'T'],
];

// ---------------------------------------------------------------- the working group notes: sign-off
export const NOTE_PARTS = [
  ['risk', 'Ethical risk map', 'Seven uses of AI, their main risks and how to reduce them'],
  ['policy', 'Policy and practice', 'Where the policy comes from, and the gaps'],
  ['assess', 'Assessment redesign', 'The marketing plan brief, made resilient'],
  ['cards', 'When to use AI', 'Eight decisions, each with its reason'],
  ['swot', 'SWOT', 'Strengths, weaknesses, opportunities and threats'],
];

// ---------------------------------------------------------------- part 2: the case
// Each step: when, who, what they say, the question, the options [text, ok, why].
export const CASE = [
  { id: 'c1', at: '08:05', who: 'Mark', role: 'Curriculum manager', voice: 'c1', exhibit: 'detector',
    say: "The detector says Daria's draft is 87 percent AI. Just record it as misconduct and put a zero on it. I need these cases closed before the committee.",
    q: 'What does the 87% actually show?', opts: [
      ['That 87% of the draft was written by AI', false, 'The score is the detector\'s confidence that the text looks AI-like. It isn\'t a measure of how much was written by AI.'],
      ['That Daria cheated', false, 'No detector can prove that (Jisc). And they misfire more often on writers whose first language isn\'t English.'],
      ['Only that the detector rates the text as AI-like. It proves nothing, and detectors are less reliable for writers whose first language isn\'t English', true, 'Right. Your policy, clause B: a score is never, on its own, evidence.'],
    ] },
  { id: 'c2', at: '08:20', who: 'Jo', role: 'Head of Quality', voice: 'c2', exhibit: 'record',
    say: "Daria's in her second year here. English is her second language, she has near-perfect attendance, and her work's been steady. What do we do first?",
    q: 'What comes first?', opts: [
      ['Run the draft through two more detectors to be sure', false, 'More of the same unreliable evidence. Three guesses don\'t make a fact, and it hardens everyone\'s first impression.'],
      ['Look at the evidence we already have: her drafts, her earlier work, and what the brief allowed', true, 'Start with real evidence, and check what the rules actually were.'],
      ['Record it now and let her appeal if she disagrees', false, 'That puts the burden on the learner and skips a fair process.'],
    ] },
  { id: 'c3', at: '08:40', who: 'Jo', role: 'Head of Quality', voice: 'c3', exhibit: 'drafts',
    say: "Her draft history shows notes and three drafts over two weeks. Her earlier assignments read the same way. But the evaluation section is far more polished than the rest.",
    q: 'What does the evidence suggest?', opts: [
      ['It\'s clearly all AI', false, 'The notes and drafts over two weeks show the work growing. That isn\'t what a pasted answer looks like.'],
      ['Mostly her own work, with one section that needs a conversation', true, 'Proportionate: the evidence supports most of it, and raises one fair question.'],
      ['There is nothing to discuss', false, 'The evaluation section is noticeably different. It is fair to ask about it, as a question rather than an accusation.'],
    ] },
  { id: 'c4', at: '09:30', who: 'Jo', role: 'Head of Quality', voice: 'c4', exhibit: 'meeting',
    say: "We need to talk to Daria about the evaluation section. How do we do it?",
    q: 'How do you hold the conversation?', opts: [
      ['Email her: "The detector caught you. Do you admit it?"', false, 'That starts from guilt, relies on the detector and gives her no fair chance to explain.'],
      ['Invite her to talk through her work, explain it isn\'t an accusation, and offer her someone to come with her', true, 'Fair and supportive: she can show what she knows, with support if she wants it.'],
      ['Ask her to rewrite the whole thing in an exam room tomorrow', false, 'That is a punishment before anyone has listened to her.'],
    ] },
  { id: 'c5', at: '10:15', who: 'Daria', role: 'Learner', voice: 'c5', exhibit: 'meeting',
    say: "I wrote it all myself. For the evaluation I used a translation app, and an AI grammar checker, because I worry about my English. Nobody said that wasn't allowed.",
    q: 'This is a draft, before she signs the authentication declaration. What is the outcome?', opts: [
      ['Misconduct: a zero for the unit', false, 'The brief set no AI rules, and it is a draft, so the college handles it (JCQ). A penalty here would be unfair.'],
      ['No misconduct. She acknowledges the tools, rewrites the evaluation in her own words in a supervised session, and the brief is fixed', true, 'Fair to Daria, protects the qualification, and fixes the real problem: the brief.'],
      ['Nothing: forget it happened', false, 'Her final work must be her own, with any AI use acknowledged (JCQ). The evaluation needs putting right before she signs.'],
    ] },
  { id: 'c6', at: '11:00', who: 'Mark', role: 'Curriculum manager', voice: 'c6', exhibit: 'email',
    say: "We pay for that detector. Why on earth aren't we trusting it? The committee will want to know.",
    q: 'What goes in your reply?', opts: [
      ['"You\'re right. We\'ll trust the score from now on."', false, 'That would repeat the same unfairness on the next learner.'],
      ['"A score can\'t prove AI use, and detectors are biased against non-native writers. Our policy treats a score as a reason to look. We decided on the evidence and a conversation."', true, 'Clear, evidence-based, and it points to the policy and the sector guidance (clause B; Jisc).'],
      ['"Detectors are rubbish. We should never have bought it."', false, 'True in spirit, maybe, but it won\'t persuade a committee. Give the reasons and the evidence.'],
    ] },
  { id: 'c7', at: '11:30', who: 'Jo', role: 'Head of Quality', voice: 'c7', exhibit: 'committee',
    say: "Last question before the committee. What do we change so the next Daria never goes through this?",
    q: 'What do you recommend?', opts: [
      ['Buy a better detector', false, 'There isn\'t a reliable one to buy. The problem is the process, not the tool.'],
      ['Ban AI tools, including translation and grammar tools, for learners with English as a second language', false, 'That singles out one group, and takes away support they rely on: an equity and fairness problem.'],
      ['Scores never decide a case; every brief states its AI level; learners are shown how to acknowledge tools, including translation and grammar tools', true, 'Integrity by design: clear expectations, fair processes, and help to do the right thing.'],
    ] },
];

// the Teams debate, after the game
export const MOTION = 'Colleges should switch off AI detection tools.';
export const FOR = [
  'They can\'t prove AI use, and every detector gives false positives (Jisc).',
  'They misjudge writers whose first language isn\'t English (Liang and others, 2023).',
  'They are easy to defeat, so they mostly catch the honest and the unlucky.',
  'Time spent on scores is better spent redesigning assessment (QAA).',
];
export const AGAINST = [
  'A flag can be a useful prompt to look again, if policy says it is never evidence.',
  'JCQ lists detection tools among the ways teachers can check authenticity.',
  'Switching them off could look like the college doesn\'t care about integrity.',
  'Some staff need a starting point while assessments are being redesigned.',
];
// the practice-based problem for the action research project
export const PROBLEMS = [
  'Assessment briefs don\'t say what AI use is allowed',
  'Staff use AI very differently across teams',
  'Learners aren\'t sure how to acknowledge AI use',
  'An assessment that is easy to complete with AI',
  'Over-reliance on AI for feedback or resources',
  'Data protection in everyday AI use',
];

export const PRACTISED = [
  'Mapping ethical risks of AI use: bias, fairness, transparency, data privacy, intellectual property, environment, equity and human oversight',
  'Tracing a policy to sector guidance (UNESCO, DfE, JCQ, Jisc, QAA) and finding the gaps between policy and practice',
  'Critiquing an assessment for AI resilience and redesigning it with the AI Assessment Scale',
  'Justifying when AI should and shouldn\'t be used, and why',
  'A SWOT analysis of AI in your setting',
  'Handling an AI misconduct concern fairly: evidence, conversation and proportion, not a detector score',
];
