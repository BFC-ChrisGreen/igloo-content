// Final Draft: the content. Every rule here comes from the Level 6 dissertation brief
// (DP6MD001 / DP6MD015 / DP6MD0001 / DP6MD010, 2026/27): stages, deadlines, ethics, chapters, AI use.
// Ellie, her project, Northshore College and everyone in it are fictional.

export const COLLEGE = 'Northshore College';
export const STUDENT = 'Ellie';
export const SUPERVISOR = 'Dr Kerr';
export const EXAMINER = 'Professor Reeve';
export const PROJECT = 'Does a gamified phishing-awareness web app improve how well college staff spot phishing emails?';
export const APP = 'CatchIt';
export const EVENING = 'Thursday 18 March 2027';

// ------------------------------------------------------------------ 1. ethics form (the desk on the right)
// [what Ellie wrote, the rule it breaks, [fix options], right index, why]
export const ETHICS = [
  ['I\'ll send fake phishing emails to every member of staff, without telling them, and record who clicks.', 'Consent',
    ['Keep it: telling people would spoil the results', 'Only volunteers take part, and the phishing emails stay inside the app and its tests', 'Send the emails to the IT team only'], 1,
    'People who haven\'t agreed can\'t consent, and being caught out could embarrass them. Testing inside the app keeps it honest.'],
  ['First-year learners (some aged 16 and 17) could take part too.', 'Under-18s',
    ['Fine: it\'s only a quiz', 'Under-18s need parental consent, so keep the study to adult staff', 'Let them take part if they tick a box'], 1,
    'The brief requires parental consent for anyone under 18. Keeping to adult staff is simpler and safer.'],
  ['Once you start, you need to finish both tests.', 'Right to withdraw',
    ['Participants can withdraw at any time, without a reason, and their data is removed', 'They can withdraw before the first test only', 'Withdrawing loses them their prize-draw entry'], 0,
    'Participants must be told they can withdraw at any time. Penalising it isn\'t a free choice.'],
  ['Results go in a spreadsheet with everyone\'s names, on my USB stick.', 'Anonymity and storage',
    ['Put a password on the spreadsheet', 'Give each person a code, keep the code list separate, and store it on the college\'s encrypted storage', 'Email it to my supervisor for safe keeping'], 1,
    'Codes give confidentiality; secure college storage and transfer protect the data. A USB stick is easy to lose.'],
  ['I\'ll send each department\'s scores to its manager.', 'Do no harm',
    ['Report only grouped, anonymous results: no individual or small-team scores', 'Share only the low scores, so managers can help', 'Share them with managers who ask'], 0,
    'Being named as bad at spotting phishing could embarrass people or affect their job. That is harm.'],
  ['Risk assessment: not needed, it\'s just a website.', 'Risk assessment',
    ['Add a short risk assessment: stress or embarrassment, data loss, and how each is reduced', 'Not needed: nobody can be physically hurt', 'Only needed if I work off site'], 0,
    '"Do no harm" includes emotional harm, and the brief asks for an assessment of potential risk.'],
];

// ------------------------------------------------------------------ 2. the plan (the whiteboard)
export const AIM_TYPES = ['The aim', 'A good objective', 'Too vague or impossible'];
// [statement, type, why]
export const AIMS = [
  ['To find out whether a gamified web app improves staff\'s ability to spot phishing emails.', 0, 'The overall purpose: one sentence, not measured by itself.'],
  ['Build a web app with at least 10 levels of realistic emails by 29 January.', 1, 'Specific, measurable and dated.'],
  ['Compare staff\'s test scores before and after two weeks of using the app.', 1, 'A clear, measurable step towards the aim.'],
  ['Review the literature on phishing and gamified training by 14 November.', 1, 'A defined task with a deadline.'],
  ['Make the college completely safe from phishing.', 2, 'No project can achieve this, or measure it.'],
  ['Learn a lot about cyber security.', 2, 'Too vague to plan or measure.'],
];
// the year's milestones, in the order they are due: [what, date]
export const MILESTONES = [
  ['Proposal and ethical approval', '16 Oct 2026'],
  ['Ethics amendments done', '30 Oct 2026'],
  ['Literature review draft to supervisor', '14 Nov 2026'],
  ['Methodology draft to supervisor', '11 Dec 2026'],
  ['Chapters 3 to 5 (experiment, artefact, pilot)', '29 Jan 2027'],
  ['Results and discussion draft', '26 Feb 2027'],
  ['Full formative draft on Canvas', '19 Mar 2027'],
  ['Final dissertation and poster, 10am', '26 Apr 2027'],
];
export const MILESTONE_SHUFFLE = [4, 0, 6, 2, 7, 1, 5, 3]; // the order they are shown in

// ------------------------------------------------------------------ 3. literature (the notice board)
export const SOURCE_TYPES = ['Strong source', 'Use with care', 'Don\'t rely on it'];
// [source, type, why]
export const SOURCES = [
  ['A 2023 peer-reviewed journal article: a controlled study of gamified security training', 0, 'Peer reviewed, recent, and a controlled study: strong evidence.'],
  ['A classic, much-cited 2006 conference paper on why people fall for phishing', 0, 'Classic literature still matters: the brief asks for classic and contemporary sources.'],
  ['National Cyber Security Centre guidance on phishing', 0, 'Official UK guidance: reliable, and useful for the problem domain.'],
  ['A security company\'s white paper: "our training cuts clicks by 90%"', 1, 'An industry figure is fine to quote, but the company sells the training. Say so, and look for independent evidence.'],
  ['A 2025 preprint that hasn\'t been peer reviewed yet', 1, 'It may be current and useful, but nobody has checked it. Say that it is a preprint.'],
  ['A blog post with no author and no references', 2, 'No way to check who wrote it or where its claims come from.'],
  ['The Wikipedia page on phishing', 2, 'A starting point for finding sources. Cite the sources it points to, not the page.'],
];
// critical or descriptive? [paragraph, isCritical, why]
export const CRITIQUE = [
  ['Vendor X (2024) says its training cuts phishing clicks by 90%. Training is therefore very effective.', 0, 'Descriptive: it repeats a claim and treats it as fact.'],
  ['Vendor X (2024) reports a 90% fall in clicks, but the figure comes from its own customers with no control group. Lee and Patel\'s (2023) controlled study found a smaller, though still real, effect of 25%, which suggests the vendor figure overstates it.', 1, 'Critical: it questions the method, compares sources, and draws a reasoned conclusion.'],
  ['I think most training is a waste of time because people never pay attention.', 0, 'Opinion with no evidence, and in the first person.'],
];

// ------------------------------------------------------------------ 4. methodology (the laptop on the left)
// problem domain: [paragraph, keep?, where it goes instead, why]
export const DOMAIN = [
  ['Phishing is the commonest way into UK organisations, and the college\'s staff training is a yearly slide deck.', true, '', 'The need: why the project is worth doing.'],
  ['Research question: does two weeks of a gamified app improve staff\'s phishing scores more than the current slide-based training?', true, '', 'The question the whole study answers.'],
  ['Scope: adult college staff who volunteer, email phishing only, one college.', true, '', 'The scope keeps the project feasible.'],
  ['A three-page history of phishing since the 1990s.', false, 'Literature review', 'Background belongs in the literature review. The problem domain should be about a page.'],
  ['The app is built in React with a Node back end.', false, 'Chapter 4: artefact', 'How it was built belongs in the artefact chapter.'],
  ['Pilot participants scored 62% on average.', false, 'Chapter 5: pilot study', 'Findings don\'t go in the methodology.'],
];
export const ANALYSIS = ['Paired comparison (paired t-test or Wilcoxon)', 'Two-group comparison (t-test or Mann-Whitney)', 'Medians and a bar chart', 'Thematic analysis'];
// [data, right analysis index, why]
export const DATA = [
  ['The same people\'s scores, before and after using the app', 0, 'Two measurements of the same people: a paired comparison.'],
  ['The app group\'s scores against the slide-training group\'s', 1, 'Two separate groups of people: an independent comparison.'],
  ['"How confident do you feel?" rated 1 to 5', 2, 'Ratings are ordinal: report medians and show the spread.'],
  ['Open comments about using the app', 3, 'Words, not numbers: look for themes.'],
];
export const SDLC = ['Analysis', 'Design', 'Implementation', 'Testing'];
// [Ellie's evidence, phase index]
export const EVIDENCE = [
  ['Requirements list from talking to the college\'s IT manager', 0],
  ['Wireframes of each level and a database diagram', 1],
  ['Sprint board and commit history in Git', 2],
  ['Test plan with expected and actual results', 3],
];

// ------------------------------------------------------------------ 5. pilot study (the flipchart)
// [what the pilot found, [amendment options], right index, why]
export const PILOT = [
  ['All five pilot participants came from the IT team, and scored 95%.',
    ['Keep IT staff: they\'re easiest to reach', 'Recruit from every department, and pilot again with non-IT staff', 'Make the test harder for IT staff only'], 1,
    'A biased sample hides the real picture, and 95% leaves no room to improve (a ceiling effect).'],
  ['The same 20 emails were used in the before and after tests.',
    ['Use the same emails in a different order', 'Use two matched sets of emails, swapped round between participants', 'Tell people the answers after the first test'], 1,
    'Seeing the same emails twice improves scores on its own: a practice effect.'],
  ['One question asked: "How much did the fun app help you?"',
    ['Reword it neutrally: "How useful was the app?" from 1 (not at all) to 5 (very)', 'Keep it: it was a fun app', 'Remove every question about the app'], 0,
    'A leading question pushes people towards an answer.'],
  ['Two people gave up because the test took 40 minutes.',
    ['Shorten the test to about 15 minutes, and state the time on the information sheet', 'Pay them to finish', 'Remove them from the results quietly'], 0,
    'Long tests lose participants, and people should know what they are agreeing to.'],
  ['The survey tool sent the results to Ellie\'s personal email.',
    ['Forward them to college email afterwards', 'Use the college\'s approved survey tool, with data kept in college storage', 'Delete the emails after reading them'], 1,
    'It breaks the secure storage she promised in her ethics form.'],
  ['The app worked on laptops but crashed on phones.',
    ['Fix the phone layout and re-test before the main study', 'Ignore it: most people use laptops', 'Ask people not to mention it'], 0,
    'The pilot is there to find problems before the real study. Fix it, and record it in the amendments section.'],
];

// ------------------------------------------------------------------ 6. the write-up (the printer)
export const CHAPTERS = [
  { id: 'res', name: 'Results', col: '#1f6fa8', rule: 'What you found, objectively: tables and graphs, no interpretation.' },
  { id: 'dis', name: 'Discussion', col: '#7a5fa0', rule: 'What it means: links to the literature, anomalies, no new results.' },
  { id: 'con', name: 'Conclusion', col: '#1e7a3a', rule: 'Short: did it answer the question, and how sure are we?' },
  { id: 'rec', name: 'Recommendations', col: '#c06a00', rule: 'Future work: methods, topics, artefact improvements.' },
  { id: 'ref', name: 'Critical reflection', col: '#b8322b', rule: 'The only chapter in the first person.' },
  { id: 'cut', name: 'Cut it', col: '#5e6872', rule: 'Overclaims, opinions, or first person outside the reflection.' },
];
// [paragraph, chapter id, why]
export const PARAS = [
  ['The app group\'s mean score rose from 58% to 79% (Table 6.2).', 'res', 'A finding, stated objectively with its table.'],
  ['Figure 6.3 shows confidence ratings by department.', 'res', 'Presenting data, without interpreting it.'],
  ['The app group improved more than the slide group, which supports Lee and Patel\'s (2023) finding that short, frequent practice works better than yearly training.', 'dis', 'Interpreting the result and linking it to the literature.'],
  ['Three participants scored lower after training, possibly because the second email set was harder for them.', 'dis', 'Discussing an anomaly.'],
  ['The app improved phishing detection in this study, but the small sample means the result is not conclusive.', 'con', 'Answers the question, and says how sure we can be.'],
  ['A future study should follow staff for six months to see whether the improvement lasts.', 'rec', 'A change to the method for future work.'],
  ['The app should add levels on phishing text messages.', 'rec', 'An improvement to the artefact.'],
  ['I underestimated how long ethics approval would take, and next time I would start recruiting earlier.', 'ref', 'Personal and in the first person: a reflection.'],
  ['I think the results prove the app is brilliant.', 'cut', 'An overclaim, an opinion, and the first person in the wrong chapter.'],
  ['New result: two extra staff tried the app after the study, and loved it.', 'cut', 'New results can\'t appear in the discussion, and this wasn\'t part of the method.'],
];

// ------------------------------------------------------------------ submission (Ellie's laptop)
// AI category on this brief: "limited support only"
export const AI_USES = [
  ['Checking spelling and grammar', true, 'Allowed: checking spelling, grammar and clarity.'],
  ['Planning the structure of a chapter', true, 'Allowed: planning or structuring her work.'],
  ['Suggesting search terms for the literature review', true, 'Allowed: ideas or prompts for her own research.'],
  ['Writing the discussion chapter', false, 'Not allowed: AI-generated text submitted as her own.'],
  ['Generating the app\'s code', false, 'Not allowed: the artefact is directly assessed, and AI-generated code is named in the brief.'],
  ['Summarising papers and pasting the summaries into the literature review', false, 'Not allowed: AI-generated text, and it skips the critical reading.'],
  ['Making up extra test results to fill a gap', false, 'Never allowed: that is fabricating data.'],
];
// declaration: [text, ok, why]
export const DECLARATIONS = [
  ['I used AI.', false, 'It doesn\'t say which tool, what for, or how she checked the output.'],
  ['I used Copilot to check the grammar in chapters 1 to 3 and to suggest search terms. I checked every suggestion: I kept some grammar fixes, and found and read my own sources from the search terms.', true, 'Tool, purpose, and how the output was evaluated and used: all three parts the declaration asks for.'],
  ['I only used AI a tiny bit, for grammar, honestly.', false, 'No tool named, and nothing about how the output was checked.'],
];
// what goes to Canvas on 26 April
export const DELIVERABLES = [
  ['The dissertation as one Word document, in the Dissertation House Style', true],
  ['A zipped project folder, or a link to the artefact', true],
  ['The poster presentation', true],
  ['The dissertation as a PDF', false],
  ['The participant spreadsheet with names in it', false],
  ['A video of the app instead of the artefact', false],
];

export const NOTE_PARTS = [
  ['ethics', 'Proposal and ethics', 'Ethics form: consent, withdrawal, anonymity, do no harm'],
  ['plan', 'Aims, objectives and plan', 'The aim, SMART objectives, and the year\'s milestones'],
  ['lit', 'Chapter 1: Literature review', 'Reliable sources, read critically'],
  ['method', 'Chapter 2: Methodology', 'Problem domain, analysis, the lifecycle'],
  ['pilot', 'Chapters 3 to 5: Experiment, artefact, pilot', 'What the pilot found, and the amendments'],
  ['write', 'Chapters 6 to 10: Results to reflection', 'Each paragraph in the right chapter'],
];

// ------------------------------------------------------------------ part 2: the poster event
// [time, who, role, voice id, exhibit (poster section), what they say, the question, [[answer, ok, why]]]
export const VIVA = [
  { id: 'v1', at: 'Q1', who: 'Professor Reeve', role: 'External examiner', voice: 'v1', exhibit: 'results',
    say: 'Scores went up after the app. How do you know that was the app, and not just doing the test a second time?',
    q: 'What should Ellie say?',
    opts: [['Because the scores went up.', false, 'That repeats the finding. It doesn\'t answer the question about cause.'],
      ['The slide group also took both tests, with matched email sets. The app group improved more, so practice alone doesn\'t explain it.', true, 'The control group and matched sets rule out the practice effect: that\'s the design doing its job.'],
      ['I\'m sure it was the app. Everyone said they enjoyed it.', false, 'Enjoyment isn\'t evidence of learning.']] },
  { id: 'v2', at: 'Q2', who: 'Professor Reeve', role: 'External examiner', voice: 'v2', exhibit: 'sample',
    say: 'Twenty-four volunteers at one college. Can you generalise from that?',
    q: 'What should Ellie say?',
    opts: [['Yes, 24 is plenty for a dissertation.', false, 'Size is only part of it: volunteers at one college may not represent anyone else.'],
      ['Not to all staff. They were volunteers at one college, who may be keener than most. It\'s evidence that a larger study is worth doing.', true, 'Honest about limits, and it points to future work. That\'s criticality.'],
      ['Sample size doesn\'t really matter in computing.', false, 'It matters in any study that measures people.']] },
  { id: 'v3', at: 'Q3', who: 'Dr Kerr', role: 'Supervisor', voice: 'v3', exhibit: 'lit',
    say: 'Why a game? Why not just shorter training?',
    q: 'What should Ellie say?',
    opts: [['Games are more fun, and everyone likes them.', false, 'An opinion, not a rationale.'],
      ['The literature pointed to short, regular practice with instant feedback. A game was a way to deliver both. A short non-game version would be a good comparison next.', true, 'It ties the decision to the literature and names a fair next step.'],
      ['My supervisor told me to.', false, 'The decisions in a dissertation are the student\'s, and need a reason.']] },
  { id: 'v4', at: 'Q4', who: 'Professor Reeve', role: 'External examiner', voice: 'v4', exhibit: 'ethics',
    say: 'Real phishing tests send fake emails to people\'s inboxes. Why didn\'t you?',
    q: 'What should Ellie say?',
    opts: [['It would have been more realistic, but people couldn\'t consent to being deceived. I tested inside the app and recorded the lower realism as a limitation.', true, 'It names the trade-off between realism and ethics, and owns the limitation.'],
      ['I didn\'t have time.', false, 'Not the real reason, and it misses the ethics.'],
      ['It wouldn\'t have made any difference.', false, 'It might have: that\'s why it\'s a limitation.']] },
  { id: 'v5', at: 'Q5', who: 'Professor Reeve', role: 'External examiner', voice: 'v5', exhibit: 'demo',
    say: 'Could you show me the app working?',
    q: 'What should Ellie do?',
    opts: [['Show the screenshots on the poster.', false, 'The artefact is part of the work: demonstrate it if asked.'],
      ['Play a level on the laptop, and show how each score is saved against a code rather than a name.', true, 'A live demonstration, linked to a design decision.'],
      ['Explain that it\'s on another laptop at home.', false, 'Bring a working demonstration to the poster event.']] },
  { id: 'v6', at: 'Q6', who: 'Dr Kerr', role: 'Supervisor', voice: 'v6', exhibit: 'reflect',
    say: 'Last one. What would you do differently?',
    q: 'What should Ellie say?',
    opts: [['Nothing. It all went to plan.', false, 'Every project has lessons. Reflection needs them.'],
      ['Pick an easier topic.', false, 'It isn\'t about the topic, it\'s about the process.'],
      ['Start recruiting earlier, and pilot with non-IT staff from the start. I\'d also follow people up after six months.', true, 'Specific, honest, and it links reflection to recommendations.']] },
];

export const PRACTISED = [
  'Writing an ethical proposal: do no harm, consent, the right to withdraw, anonymity and secure data',
  'Setting an aim and SMART objectives, and planning to the year\'s deadlines',
  'Judging sources for reliability and validity, and writing critically rather than descriptively',
  'A methodology with a focused problem domain, the right analysis for each kind of data, and the development lifecycle',
  'Running a pilot study and amending the experiment before the real thing',
  'What belongs in results, discussion, conclusion, recommendations and critical reflection',
  'Using AI within this brief\'s "limited support" rules, and declaring it properly',
  'Defending your work critically at the poster event',
];
