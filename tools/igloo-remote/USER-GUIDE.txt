IGLOO REMOTE: TRACKPAD, FACILITATOR SCREEN AND DM SCREEN ON THE SURFACE

One program for every Igloo game. Run it on the Igloo PC and open its page on the
Surface (or a phone on the same Wi-Fi). The page changes to suit whichever game is loaded.

  Trackpad       Drag to move the pointer on the wall, tap (or the big Click button) to
                 click. No Cast Mouse needed. Centre puts the pointer back in front;
                 the - / + buttons change the speed.
  Movement pad   In games where you walk round (Lockdown: Head Office) a stick and two turn
                 buttons appear beside the trackpad. Push the stick to walk (up is forward),
                 hold a turn button to turn round. Students can use it without the passcode.
  Facilitator    Timer, Pause / Resume, -1 / +1 / +5 min, Restart (tap twice),
                 messages to the wall (presets or type your own), and progress for each
                 step with its hints ("To wall" sends a hint up) and the answer (tap to reveal).
                 Some games add buttons such as Skip this step or Summon her now.
  Trackpad + facilitator   Both side by side (the default).
  The Hollow Crown         DM panel, Script, and Panel + script, plus the Trackpad.

AN APP ICON ON THE SURFACE
  Edge won't offer "Install this site as an app" for this page (it isn't https), so make a
  shortcut that opens it in its own window, with no address bar:
  1. Right-click the Surface desktop > New > Shortcut. For the location, paste
     "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe" --app=http://IGLOO-PC:8800
     (use the address this window shows). Name it Igloo Remote.
  2. For the icon: open http://IGLOO-PC:8800/favicon.ico in Edge and save it as
     igloo-remote.ico (e.g. in Documents). Then right-click the shortcut > Properties >
     Change Icon > Browse, and pick that file.
  3. Right-click the shortcut > Pin to Start or Pin to taskbar if you like.
  The window and taskbar show the Igloo Remote name and icon.

STANDBY AND THE POWER BUTTON
  Keep the launcher open on the Igloo (load the Launcher session when ICE starts) and power the
  games off and on with standby, instead of opening and closing sessions:
  - Standby: the Standby button by the logo on the wall (click it twice), or Standby on the
    Surface's facilitator screen. The room fades to dark (see-through with &alpha=1).
  - Power on: the Surface shows a power button while the games are on standby. Tap it and the
    launcher comes back with its opening animation.
  - Add &standby=1 to the launcher's address in ICE to start in standby.
  If the launcher isn't open at all, the power button says so: load the Launcher session in
  Igloo Control Panel. (If your ICE licence includes the API, igloo-remote-ice.txt can let the
  power button load the session itself: set api=on and the key. It is off by default.)

FACILITATOR PASSCODE
  Anyone with the room PIN gets the trackpad only. The facilitator and DM screens need
  the facilitator passcode: 1471. Tap "🔒 Facilitator" and enter it.
  The Surface remembers it until you tap "Student mode", which locks the facilitator
  screens again and leaves just the trackpad, ready to hand to students.
  The program on the PC checks the passcode, so a locked Surface never receives the
  answers, the timer controls or the DM screen.
  Change it in igloo-remote-facilitator-code.txt, next to the program.

SET UP (once)
1. Copy "Igloo Remote.exe" to the Igloo PC (e.g. C:\IglooContent\).
2. Double-click it. If Windows SmartScreen warns you: More info > Run anyway.
   If Windows Firewall asks, tick Private networks and Allow.
3. The window shows the address to open on the Surface and a 4-digit room PIN.
   (Optional) Put a shortcut to it in the Startup folder (Win+R, shell:startup)
   so it starts with the PC.
4. Use the game files from this pack (older copies don't talk to the remote).

EACH SESSION
1. Make sure Igloo Remote is running on the Igloo PC (its black window, minimised is fine).
2. Load a game on the Igloo as usual.
3. On the Surface, open Edge and go to the address shown, e.g. http://IGLOO-PC:8800
   Enter the PIN once; the Surface remembers it. Pin the page to Start for next time.
4. The game's name appears at the top. Press "Start the game" on the Surface or on the wall.

TIPS
- Sound: browsers need one real click on the page before they play sound. Starting from
  the Surface usually works; if it stays silent, Cast Mouse once and click the wall.
- Put the Surface in the students' hands as the trackpad, and run the facilitator view
  from a phone (open the same address on both).
- Answers stay blurred until you tap them, so you can show the Surface to the room.
- Change the PIN in igloo-remote-pin.txt, next to the program.
- The Surface and the Igloo PC must be on the same network.
- Cast Mouse still works as normal at the same time, so you can always fall back to it.
- The desktop versions only connect if you add ?remote=8800 to the address.

IF THE SURFACE STAYS ON "WAITING FOR A GAME"
  The waiting screen shows status lines. Check them against the black window:
  - "Igloo Remote: not connected": the Surface can't reach the PC (network or firewall).
  - "Game: not heard from yet": reload the WebView in Igloo (it must be the new file).
  The black window says "<game name> is linked to the Surface" once it works.
