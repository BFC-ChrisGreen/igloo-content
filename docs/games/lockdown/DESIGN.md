# Lockdown: design document (for the Unity remake)

The Unity version is a **direct remake** of the web game in `web/games/lockdown/`: same story, puzzles, answers, timings, voice lines and teaching points. Only the look, sound and polish go up. When this document and the web code disagree, this document wins; when this document is silent, copy the web code.

## The pitch

Cyber escape room, 15 minutes, a group of 4–20 in the Igloo, one person on the Surface. It is 09:14 at **Northgate Tech**. Ransomware is spreading through the network. The IT team are out, the kill switch is in the locked server room. Crack the 3-digit door code, get in, and isolate the infected machine before every file is encrypted.

**Teaching points:** spotting phishing, weak passwords built from personal facts, Caesar cipher, USB baiting, reading a firewall log against an asset register to find a compromised host.

## The room

A realistic, small, open-plan **IT office** surrounding the players (the web version is a 7.2 m x 6.4 m room; the player stands in the middle). Rainy morning outside the window. The **server room door is at the front (0°)**. Bearings below are clockwise from the front and come from the web version; keep them roughly the same so the group turns the same way. Everything clickable is near eye level, nothing on the floor.

| Bearing | Object | Click opens |
|---|---|---|
| 0° | Server room door (locked; shows a sign above it) | Keypad, or the kill switch once open |
| 15° | Door keypad, right of the door | Keypad |
| 48° | Server rack in the corner, red status lights | Attack monitor + firewall log |
| 67° | Caesar cipher wheel on Alex's desk | Cipher wheel |
| 90° | Alex's desk and PC (right of the players) | Alex's Outlook inbox |
| 115° | Desk phone on Alex's desk | Voicemail and helpdesk hints |
| 158° | USB stick on the windowsill | USB decision |
| 176° | Printer on a cabinet, page in the tray | Printout (ransom note) |
| 202° | Whiteboard (behind the players) | Whiteboard close-up |
| 223° | Wall TV, news channel | TV news |
| 232° | Wall clock | **Facilitator menu** |
| 245° | Photo frame on Sam's desk | Photo close-up |
| 270° | Sam's desk and PC (left of the players) | Sam's locked PC |
| 292° | Framed certificate above Sam's desk | Certificate close-up |
| 319° | Notice board | Asset register + notices |

Set dressing: two facing desk pods, office chairs, plants, a water cooler, filing cabinets, ceiling lights, a window with rain, posters. Desks look lived in: mugs, sticky notes, cables, headphones.

## The solution path

**Door code: 4 8 7** (in that order). **Infected machine: RECEPTION-PC (10.0.4.23).**

1. **Voicemail (desk phone).** Alex explains everything (see voice lines). The phone rings at the start until answered.
2. **Digit 1: phishing (Alex's PC).** Outlook-style inbox with 5 emails. Two are phishing: report both, and IT Security replies with **digit 1 = 4**.
   - Genuine: IT Service Desk `servicedesk@northgate-tech.co.uk` (planned maintenance, link to status page); Priya Shah (HR) team lunch at The Crown; Facilities fire alarm test.
   - Phishing: "Microsoft 365" from `no-reply@micros0ft-secure-login.com` ("URGENT: Your password expires in 1 hour", link to `https://micros0ft-secure-login.com/verify?u=alex.morgan`); "Dan Hughes" from `dan.hughes.ceo@gmail.com` (gift cards, keep it secret).
   - Pointing at a link (hover) shows its real URL in a status bar. Clicking a phishing link: −30 s with an explanation. Reporting a genuine email: −30 s. After reporting, each phish shows its red flags.
3. **Digit 2: password (Sam's PC).** Lock screen, on-screen keyboard (mouse only). Hint button: "my best friend + the year I started here". Photo frame: Sam with a dog, captioned "Me & Biscuit". Certificate: "2019 – 2024". **Password `biscuit2019`** (ignore case and spaces). Unlocked desktop shows a sticky note "2nd digit = **8**". Wrong attempts lock the screen briefly after several fails.
4. **Digit 3: Caesar cipher (whiteboard + wheel).** Whiteboard has a to-do list (including "Stop Sam writing passwords on sticky notes!!") and the coded word **VHYHQ** with a doodle of Julius Caesar and "key = 3". The cipher wheel has an outer (plain) and inner (coded) ring; set the shift with arrow buttons, click letters to decode. **VHYHQ, shift 3 → SEVEN, digit 3 = 7.**
5. **Keypad.** Enter 4 8 7, OK. Wrong code: −30 s and "ACCESS DENIED". Correct: door opens, sound and light change, attacker's voice line, kill switch console opens.
6. **USB stick (optional side quest).** Labelled "PAYROLL 2024 — CONFIDENTIAL". Two choices: "Plug it into Sam's PC" (−60 s, baiting explanation) or "Hand it in to IT Security, unopened" (+30 s bonus). The notice board warns about found USB sticks.
7. **Find the infected machine.** Attack monitor on the rack: "RANSOMWARE: encrypting the file server" progress bar tied to the timer, and a firewall log. `10.0.4.23` contacts `185.220.101.47` on port 4444 every 30 seconds. Rows are clickable to highlight. The printer's ransom note footer says "Sent from: 10.0.4.23". The **asset register** on the notice board maps IPs to machines.
   - Asset register (network 10.0.4.0/24): ALEX-PC 10.0.4.11 (Alex Morgan, IT) · SAM-PC 10.0.4.12 (Sam Patel, IT) · FILE-SERVER 10.0.4.5 (Server room) · **RECEPTION-PC 10.0.4.23 (Lee Turner, Reception)** · PRINTER-01 10.0.4.40 (Main office) · CCTV-NVR 10.0.4.60 (Server room) · HR-LAPTOP 10.0.4.31 (Priya Shah, HR)
   - Full firewall log is in `web/games/lockdown/src/apps.js` (LOG); copy it exactly.
8. **Kill switch** (inside the server room): one ISOLATE button per machine in the asset register. Wrong machine: −60 s. **RECEPTION-PC** wins.

The TV runs a news ticker: "EXPERTS: ISOLATE INFECTED MACHINES FROM THE NETWORK IMMEDIATELY · DO NOT PAY THE RANSOM · INFECTED PCS OFTEN "PHONE HOME" TO ATTACKERS EVERY FEW SECONDS · REPORT ATTACKS TO THE NCSC".

## Hints (desk phone, two tiers each)

Copy the HINTS list in the web `apps.js` word for word: inbox, Sam's PC, whiteboard code, the door, "anything left lying around?", the kill switch. Second tier unlocks after the first. Count hints used for the end screen.

## Story timeline and voice lines

Voice lines (text and existing Piper audio) are in `web/games/lockdown/src/voices.js`; reuse the audio or regenerate with the same text. Styles: PA (building tannoy, reverb, from all round), phone (band-limited, from the phone), evil (pitched down, distorted, from the server rack).

| When | Line | Who / where |
|---|---|---|
| Start | pa_start: "Attention all staff. A cyber attack is in progress…" | PA |
| After pa_start | Phone rings until answered → alex1 voicemail | Phone |
| 2:30 elapsed | evil1: "Hello, Northgate. Your network belongs to us now…" | Rack |
| Half time, door still shut | Phone rings → alex2 | Phone |
| 5:00 left | pa_warn: "Five minutes until total shutdown." | PA |
| Door opens | evil_door: "Clever. You found the door code. But which machine is mine?" | Rack |
| 2:00 left, not won | evil2: "Two minutes left. You will never find me in time." | Rack |
| Win | pa_win: "The cyber attack has been contained…" | PA |
| Lose | evil_lose: "Encryption complete…" | Rack |

Subtitles for every line, at the front and the back of the room.

## Sound

Surround, placed by bearing: room tone, air-con hum, server fans behind the door (louder when it opens), rain on the window, clock tick, cars passing outside, keyboard clicks and mouse foley when objects open. Generative tense music that intensifies as time runs down. Penalties: red flash and an error sting. Mix loud with a limiter.

## Screens

- **Start:** LOCKDOWN title, B&FC logo top-left, "Northgate Tech · IT office · 09:14", the pitch, how to play ("Start with the voicemail on the desk phone"), START.
- **Win:** time taken, hints used, penalties, USB outcome, and "What you practised": phishing, passwords, Caesar cipher, USB baiting, firewall logs. Play again.
- **Lose:** what was solved, the answers, Play again.
- **Facilitator menu** (wall clock): pause, +5 minutes, sound on/off, restart (click twice), show answers (click twice), speaker and direction tests, music and effects levels.

## Mood

Normal: cold morning daylight through rain, overhead fluorescent lights, monitors glowing. Lockdown: a red rotating warning light above the server room door and the door sign reading LOCKDOWN. Door open: amber light spilling out of the server room, fans roar. Won: lights return to calm white, sign "ATTACK STOPPED" in green. Lost: screens go red, sign "ENCRYPTED".
