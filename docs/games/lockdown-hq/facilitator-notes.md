# Lockdown: Head Office: facilitator notes

The Lockdown escape room spread over a whole office floor. The group starts in reception and has to walk round the building to find the three digits of the server room door code, then stop the ransomware from inside the server room.

**Length:** 20 to 25 minutes (20-minute clock by default, `&time=25` in the address for 25).

## Moving round

- **Click to walk.** Click the floor to walk there, click a room sign over a doorway to walk to that room, or click anything far away to walk up to it and open it.
- **Movement pad on the Surface.** With Igloo Remote running, the Surface shows a stick and two turn buttons beside the trackpad. Push the stick to walk (up is forward, shown by the yellow arrow on the floor), hold a turn button to turn round. Students can use it without the facilitator passcode.
- **Desktop version:** W/A/S/D to walk, drag or Q/E to turn, and a row of room buttons along the top.
- If the group gets lost, the facilitator screen has **Bring them back to reception**.

## The building

Reception (TV news, a clock) leads to a corridor. Off the corridor: the open office (Alex's and Sam's desks), the kitchen and printer, and the locked server room. The meeting room (whiteboard, USB stick on the windowsill) is through the open office.

## Answers

| Step | Where | Answer |
|---|---|---|
| Phishing inbox | Alex's computer, open office | Report the fake Microsoft 365 email and the Dan Hughes email. IT Security sends digit **4**. |
| Sam's PC | Sam's computer, open office | Password **biscuit2019** (pet's name from the photo, year from the certificate). Digit **8**. |
| Whiteboard | Meeting room | **VHYHQ** with the Caesar key 3 = SEVEN. Digit **7**. |
| Door | Keypad by the server room door, corridor | **487** |
| USB stick | Meeting room windowsill | Hand it in to IT Security (+30 s). Plugging it in costs 60 s. |
| Kill switch | Server room | 10.0.4.23 is beaconing to 185.220.101.47: isolate **RECEPTION-PC**. |

The same answers and two-tier hints are on the facilitator screen of the Igloo Remote and behind the clock in reception (facilitator menu).

## What it teaches

Phishing (check the real sender, hover before clicking), passwords built from personal facts, why a Caesar cipher is weak, USB baiting, and reading firewall logs against an asset register to isolate an infected host.
