using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;

namespace Igloo.Lockdown
{
    public enum UsbChoice { None, Plugged, Handed }

    /// <summary>
    /// Lockdown's rules, with no Unity dependency. Time only moves through Tick(dt).
    /// The Director listens to the events and drives the room, sound and screens.
    /// </summary>
    public sealed class LockdownGame
    {
        // ------------------------------------------------------------ state
        public float Total { get; private set; }
        public float Left { get; private set; }
        public float Elapsed { get; private set; }
        /// <summary>Always-running clock (seconds) for short timers like lockouts; moves even when paused.</summary>
        public float Clock { get; private set; }
        public bool Started { get; private set; }
        public bool Over { get; private set; }
        public bool Won { get; private set; }
        public bool Paused { get; set; }
        public bool DoorOpen { get; private set; }
        public bool InboxSolved { get; private set; }
        public bool PcSolved { get; private set; }
        public bool KillSolved { get; private set; }
        public UsbChoice Usb { get; private set; }
        public int Penalties { get; private set; }
        public int Bonus { get; private set; }
        public readonly HashSet<string> HintsUsed = new HashSet<string>();

        public readonly InboxState Inbox;
        public readonly PasswordState Pc;
        public readonly CipherState Cipher = new CipherState();
        public readonly KeypadState Keypad;
        public readonly KillState Kill;

        /// <summary>Fraction of the file server encrypted (0..1), for the attack monitor.</summary>
        public float Encrypted => Started ? Math.Clamp(1f - Left / Total, 0f, 1f) : 0f;

        // ------------------------------------------------------------ events
        public event Action OnStart;
        /// <summary>seconds, reason shown to players</summary>
        public event Action<int, string> OnPenalty;
        public event Action<int> OnBonus;
        public event Action OnDoor;
        public event Action OnWin;
        public event Action OnLose;
        /// <summary>Timed story beats: evil1, alex2, pa_warn, evil2.</summary>
        public event Action<string> OnStory;
        /// <summary>Something changed that screens should redraw.</summary>
        public event Action OnChanged;

        readonly HashSet<string> _fired = new HashSet<string>();
        readonly List<(float at, Action act)> _timers = new List<(float, Action)>();

        public LockdownGame(float minutes = LockdownData.Minutes)
        {
            Total = Left = minutes * 60f;
            Inbox = new InboxState(this);
            Pc = new PasswordState(this);
            Keypad = new KeypadState(this);
            Kill = new KillState(this);
        }

        public void Start()
        {
            if (Started) return;
            Started = true;
            OnStart?.Invoke();
            Changed();
        }

        public void Tick(float dt)
        {
            Clock += dt;
            for (int i = 0; i < _timers.Count; i++)
            {
                if (Clock < _timers[i].at) continue;
                var act = _timers[i].act;
                _timers.RemoveAt(i--);
                act();
            }
            if (!Started || Over || Paused) return;
            Left -= dt;
            Elapsed += dt;
            Story();
            if (Left <= 0)
            {
                Left = 0;
                Over = true;
                OnLose?.Invoke();
                Changed();
            }
        }

        /// <summary>Run something after a delay on the game clock (keeps timing testable).</summary>
        public void After(float seconds, Action act) => _timers.Add((Clock + seconds, act));

        void Story()
        {
            void Once(string id, bool cond)
            {
                if (cond && _fired.Add(id)) OnStory?.Invoke(id);
            }
            Once("evil1", Elapsed > LockdownData.Evil1AfterSeconds);
            Once("alex2", Elapsed > Total * LockdownData.Alex2AtFraction && !DoorOpen);
            Once("pa_warn", Left <= LockdownData.PaWarnSecondsLeft);
            Once("evil2", Left <= LockdownData.Evil2SecondsLeft && !KillSolved);
        }

        public bool StoryFired(string id) => _fired.Contains(id);

        public void Penalty(int seconds, string why)
        {
            if (Over) return;
            Left -= seconds;
            Penalties += seconds;
            OnPenalty?.Invoke(seconds, why);
            if (Left <= 0 && Started)
            {
                Left = 0;
                Over = true;
                OnLose?.Invoke();
            }
            Changed();
        }

        public void AddTime(int seconds)
        {
            Left += seconds;
            Bonus += seconds;
            OnBonus?.Invoke(seconds);
            Changed();
        }

        /// <summary>Facilitator: add time without counting it as a bonus on the end screen.</summary>
        public void FacilitatorAddTime(int seconds)
        {
            Left += seconds;
            Changed();
        }

        internal void OpenDoor()
        {
            if (DoorOpen || Over) return;
            DoorOpen = true;
            OnDoor?.Invoke();
            Changed();
        }

        internal void Win()
        {
            if (Over) return;
            Over = Won = true;
            OnWin?.Invoke();
            Changed();
        }

        internal void SolveInbox() { InboxSolved = true; Changed(); }
        internal void SolvePc() { PcSolved = true; Changed(); }
        internal void SolveKill() { KillSolved = true; Changed(); }

        public void Changed() => OnChanged?.Invoke();

        // ------------------------------------------------------------ USB
        public bool ChooseUsb(UsbChoice choice)
        {
            if (Usb != UsbChoice.None || choice == UsbChoice.None || Over) return false;
            Usb = choice;
            if (choice == UsbChoice.Plugged) Penalty(LockdownData.UsbPlugPenalty, "Baiting attack! −60 seconds.");
            else AddTime(LockdownData.UsbHandBonus);
            Changed();
            return true;
        }

        // ------------------------------------------------------------ hints
        public bool HintShown(string id, int step) => HintsUsed.Contains(id + step);

        public bool HintAvailable(string id, int step) => step == 0 || HintShown(id, step - 1);

        public bool ShowHint(string id, int step)
        {
            if (!HintAvailable(id, step)) return false;
            bool added = HintsUsed.Add(id + step);
            if (added) Changed();
            return added;
        }

        public bool HintDone(string id) => id switch
        {
            "inbox" => InboxSolved,
            "pc" => PcSolved,
            "wb" => DoorOpen || Cipher.Plain.Contains(LockdownData.CipherAnswer),
            "door" => DoorOpen,
            "usb" => Usb != UsbChoice.None,
            "kill" => KillSolved,
            _ => false,
        };

        // ------------------------------------------------------------ facilitator
        /// <summary>The next unsolved step, for the facilitator's Skip button. Null when nothing is left to skip.</summary>
        public string NextStep()
        {
            if (!Started || Over) return null;
            if (!InboxSolved) return "phishing";
            if (!PcSolved) return "Sam's PC";
            if (!DoorOpen) return "door";
            if (!KillSolved) return "kill switch";
            return null;
        }

        public void SkipStep()
        {
            switch (NextStep())
            {
                case "phishing": Inbox.SolveAll(); break;
                case "Sam's PC": Pc.ForceUnlock(); break;
                case "door": Keypad.ForceOpen(); break;
                case "kill switch": Kill.Isolate(LockdownData.Infected); break;
            }
        }

        public string AnswersText()
        {
            var sb = new StringBuilder();
            foreach (var a in LockdownData.Answers) sb.Append("<color=#ffc040><b>").Append(a[0]).Append("</b></color>\n").Append(a[1]).Append("\n\n");
            return sb.ToString().TrimEnd();
        }

        public string ProgressText()
        {
            string D(bool b) => b ? "done" : "—";
            return "Progress\n\n" +
                   $"Phishing: {D(InboxSolved)}\nSam's PC: {D(PcSolved)}\nDoor: {(DoorOpen ? "open" : "locked")}\n" +
                   $"USB: {(Usb == UsbChoice.None ? "—" : Usb == UsbChoice.Handed ? "handed in" : "plugged in")}\n" +
                   $"Kill switch: {D(KillSolved)}\nHints used: {HintsUsed.Count}\nPenalties: {Penalties}s";
        }

        // ============================================================ puzzles

        public sealed class InboxState
        {
            readonly LockdownGame _g;
            public readonly List<LockdownData.Email> Emails = LockdownData.Emails().ToList();
            public readonly HashSet<LockdownData.Email> Read = new HashSet<LockdownData.Email>();
            public readonly HashSet<LockdownData.Email> Reported = new HashSet<LockdownData.Email>();
            public bool ReplyArrived { get; private set; }

            internal InboxState(LockdownGame g) => _g = g;

            public int Unread => Emails.Count(e => !Read.Contains(e));

            public void Open(LockdownData.Email e) { if (Read.Add(e)) _g.Changed(); }

            public enum ReportResult { Already, Genuine, Reported, LastOne }

            public ReportResult Report(LockdownData.Email e)
            {
                if (e.Reply || Reported.Contains(e)) return ReportResult.Already;
                if (!e.Phish)
                {
                    _g.Penalty(LockdownData.WrongReportPenalty, "That email was genuine! Reporting real emails wastes the security team's time. −30 seconds.");
                    return ReportResult.Genuine;
                }
                Reported.Add(e);
                if (Emails.Where(m => m.Phish).All(Reported.Contains) && !_g.InboxSolved)
                {
                    _g.SolveInbox();
                    _g.After(1.2f, ArriveReply);
                    return ReportResult.LastOne;
                }
                _g.Changed();
                return ReportResult.Reported;
            }

            void ArriveReply()
            {
                if (ReplyArrived) return;
                ReplyArrived = true;
                Emails.Insert(0, LockdownData.ReplyEmail());
                _g.Changed();
            }

            /// <summary>True if the link was a phishing link (and the penalty was applied).</summary>
            public bool ClickLink(LockdownData.Email e)
            {
                if (!e.Phish) return false;
                _g.Penalty(LockdownData.PhishLinkPenalty, "You clicked a phishing link! In real life this fake page would steal your password. −30 seconds.");
                return true;
            }

            internal void SolveAll()
            {
                foreach (var e in Emails.Where(m => m.Phish)) Reported.Add(e);
                if (!_g.InboxSolved) { _g.SolveInbox(); ArriveReply(); }
            }
        }

        public sealed class PasswordState
        {
            readonly LockdownGame _g;
            public string Typed { get; private set; } = "";
            public string Error { get; private set; } = "";
            public int Fails { get; private set; }
            public float LockUntil { get; private set; }
            public bool Unlocked { get; private set; }
            public float UnlockedAt { get; private set; }
            public bool HintVisible { get; set; }

            internal PasswordState(LockdownGame g) => _g = g;

            public bool LockedOut => _g.Clock < LockUntil;
            public float LockoutLeft => Math.Max(0, LockUntil - _g.Clock);

            public void Type(char c)
            {
                if (Unlocked || LockedOut || Typed.Length >= 24) return;
                Typed += c;
                Error = "";
                _g.Changed();
            }

            public void Backspace()
            {
                if (Unlocked || LockedOut || Typed.Length == 0) return;
                Typed = Typed.Substring(0, Typed.Length - 1);
                _g.Changed();
            }

            public enum Result { Empty, Locked, Wrong, LockedOut, Unlocked }

            public Result Submit()
            {
                if (Unlocked) return Result.Unlocked;
                if (LockedOut) return Result.Locked;
                if (Typed.Length == 0) return Result.Empty;
                if (Matches(Typed))
                {
                    Unlocked = true;
                    UnlockedAt = _g.Clock;
                    _g.SolvePc();
                    return Result.Unlocked;
                }
                Fails++;
                Typed = "";
                if (Fails % 3 == 0)
                {
                    LockUntil = _g.Clock + 15f;
                    Error = "Too many wrong attempts.";
                    _g.Changed();
                    return Result.LockedOut;
                }
                Error = "That password is incorrect. Try again.";
                _g.Changed();
                return Result.Wrong;
            }

            /// <summary>Case and spaces are ignored.</summary>
            public static bool Matches(string typed) =>
                new string(typed.Where(ch => !char.IsWhiteSpace(ch)).ToArray()).ToLowerInvariant() == LockdownData.Password;

            internal void ForceUnlock()
            {
                if (Unlocked) return;
                Unlocked = true;
                UnlockedAt = _g.Clock;
                _g.SolvePc();
            }
        }

        public sealed class CipherState
        {
            public int Shift { get; private set; }
            public string Coded { get; private set; } = "";
            public string Plain { get; private set; } = "";

            public void SetShift(int k) => Shift = ((k % 26) + 26) % 26;

            /// <summary>Coded letter shown on the inner ring at position i (the outer ring shows plain letter i).</summary>
            public char CodedAt(int i) => (char)('A' + (i + Shift) % 26);

            /// <summary>Click the inner ring at position i: adds that coded letter and its plain letter.</summary>
            public void Decode(int i)
            {
                i = ((i % 26) + 26) % 26;
                if (Coded.Length >= 12) Clear();
                Coded += CodedAt(i);
                Plain += (char)('A' + i);
            }

            /// <summary>Decode by coded letter (keyboard, tests): finds where that letter sits on the inner ring.</summary>
            public void DecodeLetter(char coded) => Decode(char.ToUpperInvariant(coded) - 'A' - Shift);

            public void Clear() { Coded = ""; Plain = ""; }

            public static string Decrypt(string text, int key) =>
                new string(text.Select(ch => char.IsLetter(ch) ? (char)('A' + ((char.ToUpperInvariant(ch) - 'A' - key) % 26 + 26) % 26) : ch).ToArray());
        }

        public sealed class KeypadState
        {
            readonly LockdownGame _g;
            public string Entry { get; private set; } = "";
            /// <summary>"", "ok" or "bad"</summary>
            public string State { get; private set; } = "";
            public string Message { get; private set; } = "Enter the 3-digit code";
            int _badSerial;

            internal KeypadState(LockdownGame g) => _g = g;

            public enum Result { Typed, Cleared, TooShort, Denied, Granted, Ignored }

            public Result Press(string key)
            {
                if (_g.Over || _g.DoorOpen) return Result.Ignored;
                if (key == "OK") return Check();
                if (key == "C") Entry = "";
                else if (Entry.Length < 3 && key.Length == 1 && char.IsDigit(key[0])) Entry += key;
                State = "";
                Message = "Enter the 3-digit code";
                _g.Changed();
                return key == "C" ? Result.Cleared : Result.Typed;
            }

            Result Check()
            {
                if (Entry.Length < 3)
                {
                    Message = "The code has 3 digits";
                    _g.Changed();
                    return Result.TooShort;
                }
                if (Entry == LockdownData.Code)
                {
                    State = "ok";
                    Message = "ACCESS GRANTED";
                    _g.OpenDoor();
                    return Result.Granted;
                }
                State = "bad";
                Message = "ACCESS DENIED  (−30 seconds)";
                Entry = "";
                int serial = ++_badSerial;
                _g.Penalty(LockdownData.WrongCodePenalty, "ACCESS DENIED. −30 seconds.");
                _g.After(2.5f, () =>
                {
                    if (serial != _badSerial || State != "bad") return;
                    State = "";
                    Message = "Enter the 3-digit code";
                    _g.Changed();
                });
                return Result.Denied;
            }

            internal void ForceOpen()
            {
                Entry = LockdownData.Code;
                State = "ok";
                Message = "ACCESS GRANTED";
                _g.OpenDoor();
            }
        }

        public sealed class KillState
        {
            readonly LockdownGame _g;
            public readonly HashSet<string> Wrong = new HashSet<string>();
            public bool Done { get; private set; }

            internal KillState(LockdownGame g) => _g = g;

            public enum Result { Ignored, Wrong, Isolated }

            public Result Isolate(string machine)
            {
                if (Done || _g.Over || Wrong.Contains(machine)) return Result.Ignored;
                if (machine == LockdownData.Infected)
                {
                    Done = true;
                    _g.SolveKill();
                    _g.After(1.2f, _g.Win);
                    return Result.Isolated;
                }
                Wrong.Add(machine);
                _g.Penalty(LockdownData.WrongIsolatePenalty, $"{machine} wasn't infected. The ransomware is still spreading. −60 seconds.");
                return Result.Wrong;
            }
        }
    }
}
