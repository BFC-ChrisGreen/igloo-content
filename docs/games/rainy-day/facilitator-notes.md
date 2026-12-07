# Rainy Day: facilitator notes

A 30-minute escape room for Level 3 learners on disaster recovery and business continuity, set at Pour Decisions, the four-café chain from the data analytics sessions.

**Play it:** [desktop version](https://bfc-chrisgreen.github.io/igloo-content/Built-Games/Desktop%20versions/rainy-day-desktop.html) (one browser tab, nothing to install). For a Teams session, open it on your screen and share that window; the group tells you what to click. It also runs in the Igloo from the launcher.

## The story

It is a Friday evening with an amber weather warning: a storm surge is due at high tide. The owner realises the business has no plan for when things go wrong. The group writes its first disaster recovery and business continuity plan before the storm arrives. Signing the plan off moves the clock on to the storm night, and the group works through seven messages from staff using **their own plan**: the backup copies they chose are the only ones they can restore from.

## How it meets the aim and objectives

| Objective | Where in the game |
|---|---|
| 1. Understand the importance of disaster recovery | The storm night: a flooded server, ransomware, a week without the main café. The debrief shows what the plan saved. |
| 2. Identify key components of a business continuity plan | The plan binder's six parts: impact analysis, recovery targets, backups, recovery site, roles and communication, testing. |
| 3. Develop a basic disaster recovery plan | Part 1: the group builds the plan station by station. The win screen prints it (or saves it as a PDF) for their portfolio. |

The two tasks are covered too: **plan development** is part 1, and the **scenario-based exercise** is part 2.

## Fitting it round your tutor-led delivery

The timer can be paused at any point from the facilitator menu (click the wall clock above the cork board), so you can stop after a station and teach or discuss it.

1. **Disaster recovery overview:** before starting, or pause after the voicemail.
2. **Business continuity planning:** pause after the cork board (impact analysis) and the till (RTO and RPO).
3. **Implementation:** pause after the backup box, the banners and the staff laptop, then talk about testing before they sign it off.
4. **Interactive activity:** the storm night. Afterwards, use the win screen's "Lessons for the real thing" for the debrief.

If you pause for discussion, use **Add 5 minutes** to keep the 30-minute pressure fair.

## The stations (part 1)

| Where | Station | What they decide |
|---|---|---|
| Cork board (behind, left) | Business impact analysis | Six activities: critical (MTD 4 hours), important (1 day) or can wait (1 week) |
| Till (counter, left) | Recovery targets | An RTO and RPO for four systems. Rule: the slowest, cheapest target that still meets the need. Opens after the cork board. |
| Backup box (café table, right) | Backup strategy | Choose copies until the 3-2-1 checklist is all ticked: three copies, two kinds of storage, one off site, one offline, the till's 15-minute RPO, under £60 a month |
| Any café banner (corners) | Recovery site | Which café is the standby (it must not share the flood risk), then hot, warm or cold standby for each RTO |
| Staff laptop (corner table, left) | Roles and communication | Who leads, who checks safety, who talks to customers, who restores; where the contact list lives; the customer message template |
| Owner's laptop (counter, right) | The plan binder | Shows the plan as it builds. Choose how it will be tested, then sign it off. |

The phone on the right wall has the voicemail and two hints per station. The first hint is free; the second costs 30 seconds. Wrong answers cost 30 seconds.

## Answers

**Impact analysis:** critical: payments, food safety records · important: click-and-collect, supplier orders · can wait: payroll, loyalty app.

**Recovery targets (RTO / RPO):** tills 1 hour / 15 minutes · website 12 hours / 24 hours · payroll 3 days / 1 week · loyalty app 3 days / 24 hours.

**Backups:** any mix that ticks every rule. It must include the 15-minute cloud backup and an offline copy. For example: NAS under the counter + cloud every 15 minutes + USB drive taken home (£38 a month).

**Recovery site:** Poulton (inland). Tills: hot standby. Office work: warm. Payroll and loyalty: cold.

**People:** the owner leads · Dan, site safety · Priya, communications · Coastline IT, technical recovery. Contact list: printed and on every manager's phone. Message: the template with the gaps.

**Testing:** monthly test restore, tabletop exercise every six months, review after any change.

**The storm night:**
1. 06:10, Dan: stay out of the water, keep everyone away, phone the owner to start the plan.
2. 06:30: card payments first.
3. 07:15: restore the sales records from the newest copy that wasn't in the café (the 15-minute cloud backup).
4. 09:20, ransomware: unplug the laptop from the network and turn off its Wi-Fi, then phone Coastline IT. Don't pay.
5. 09:45: restore the office files from the offline copy (the attackers deleted the cloud versions).
6. 10:30: Fleetwood's work goes to Poulton.
7. 11:00: the honest post saying which café is closed, which are open, what to do and when the next update is.

## Discussion questions for the debrief

- Which part of your plan saved the most on the storm night? Which part would you change?
- Why does the standby site have to be somewhere else, and not just a different building?
- The cloud backup was the newest copy, so why wasn't it safe from ransomware? What makes an offline or locked copy different?
- When was the last time you tested restoring something from a backup?
- Who in your own workplace or college would play each role in an incident?

## Facilitator controls

Click the wall clock (above the cork board): pause, add 5 minutes, sound, restart (click twice), show answers (click twice), and skip the next station or storm step. URL options: `?time=40` for a longer game.
