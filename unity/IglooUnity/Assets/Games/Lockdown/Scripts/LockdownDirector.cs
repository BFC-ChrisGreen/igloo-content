using System;
using System.Collections.Generic;
using IglooCore;
using UnityEngine;
using UnityEngine.SceneManagement;

namespace Igloo.Lockdown
{
    /// <summary>
    /// Runs Lockdown: owns the rules, opens close-ups when things are clicked, plays the story on its timeline,
    /// and drives the room's mood, sound and screens. Also the facilitator menu's hooks.
    /// </summary>
    [DefaultExecutionOrder(-50)]
    public sealed class LockdownDirector : MonoBehaviour, ILockdownHost, IFacilitatorHooks
    {
        public LockdownAssets assets;
        public LockdownRoom room;
        public float minutes = LockdownData.Minutes;

        public static LockdownDirector Instance { get; private set; }

        LockdownGame _game;
        LockdownSounds _sfx;
        IglooPanelHost _panels;
        IglooAudio _audio;
        IglooTensionMusic _music;

        InboxApp _inbox;
        LockScreenApp _lock;
        CipherWheelApp _wheel;
        PhoneApp _phone;
        KeypadApp _keypad;
        RackApp _rack;
        KillApp _kill;
        UsbApp _usb;
        TvApp _tv;
        PictureApp _whiteboard, _photo, _cert, _notice, _printer;
        IglooFacilitatorMenu _menu;

        readonly Dictionary<string, LockdownObject> _objects = new Dictionary<string, LockdownObject>();
        readonly Dictionary<string, float> _bearing = new Dictionary<string, float>();
        readonly List<string> _messages = new List<string> { "alex1" };
        readonly HashSet<string> _heard = new HashSet<string>();
        readonly List<(float at, Action act)> _later = new List<(float, Action)>();
        string _playing;

        // phone ringing
        string _ringingFor;
        int _ringsLeft;
        float _nextRing;
        Action _ringDone;
        AudioSource _ringSrc;

        AudioSource _fans;
        int _lastSec = -1;
        float _alarmT, _clockT, _carAt, _mirrorT;
        bool _mirrorsDirty;
        bool _ransomShown;

        public LockdownGame Game => _game;
        public LockdownAssets Assets => assets;
        public LockdownSounds Sfx => _sfx;
        public IReadOnlyList<string> Messages => _messages;

        void Awake()
        {
            Instance = this;
            _game = new LockdownGame(minutes);
            _sfx = new LockdownSounds();
            _audio = IglooAudio.Instance != null ? IglooAudio.Instance : new GameObject("Igloo Audio").AddComponent<IglooAudio>();
            if (FindAnyObjectByType<IglooSubtitles>() == null) _audio.gameObject.AddComponent<IglooSubtitles>();
            if (FindAnyObjectByType<IglooMarker>() == null) _audio.gameObject.AddComponent<IglooMarker>();
            _music = _audio.gameObject.AddComponent<IglooTensionMusic>();
            _panels = IglooPanelHost.Instance != null ? IglooPanelHost.Instance : new GameObject("Igloo Panels").AddComponent<IglooPanelHost>();
        }

        void OnDestroy()
        {
            if (Instance == this) Instance = null;
        }

        void Start()
        {
            _inbox = new InboxApp(this);
            _lock = new LockScreenApp(this);
            _wheel = new CipherWheelApp(this);
            _phone = new PhoneApp(this);
            _keypad = new KeypadApp(this);
            _rack = new RackApp(this);
            _kill = new KillApp(this);
            _usb = new UsbApp(this);
            _tv = new TvApp();
            _whiteboard = new PictureApp("Whiteboard", "back wall, beside the window", () => assets.whiteboard);
            _photo = new PictureApp("Photo frame", "on Sam's desk", () => assets.photo, 1300, 880);
            _cert = new PictureApp("Certificate", "on the wall above Sam's desk", () => assets.cert, 1300, 880);
            _notice = new PictureApp("Notice board", "above the filing cabinet", () => assets.notice);
            _printer = new PictureApp("Printer", "a page left in the output tray", () => assets.printout, 900, 880, root =>
            {
                Draw.Rr(root, 800, 200, 740, 560, 14, "#20252c");
                Draw.Wrap(root, "Ransomware often prints its ransom note on every printer it can reach.\n\nThe printer logs which computer sent each job. Check the footer of this page.",
                    840, 260, 660, 32, 46, "#e8ecf0", false, -1, 11);
            });
            _menu = new IglooFacilitatorMenu(this);

            var rig = IglooRig.Instance;
            Vector3 eye = rig != null ? rig.EyePosition : new Vector3(0, 1.6f, 0);
            foreach (var o in FindObjectsByType<LockdownObject>())
            {
                _objects[o.id] = o;
                var centre = o.GetComponent<Collider>() != null ? o.GetComponent<Collider>().bounds.center : o.transform.position;
                _bearing[o.id] = IglooMath.Bearing(centre - eye);
                var click = o.GetComponent<IglooClickable>();
                string id = o.id;
                if (click != null) click.onClick.AddListener(() => Clicked(id));
                if (id == "clock" && o.GetComponent<IglooAlwaysClickable>() == null) o.gameObject.AddComponent<IglooAlwaysClickable>();
            }
            _bearing["door"] = 0f;
            if (!_bearing.ContainsKey("window")) _bearing["window"] = 153f;

            // In-room screens mirror the close-ups.
            if (room != null)
            {
                if (room.alexScreen != null) _inbox.Mount(room.alexScreen, false);
                if (room.samScreen != null) _lock.Mount(room.samScreen, false);
                if (room.rackScreen != null) _rack.Mount(room.rackScreen, false);
                if (room.tvScreen != null) TvNews.Build(room.tvScreen, 0, 0, room.tvScreen.rect.width, room.tvScreen.rect.height);
                room.SetWheel(0);
                room.SetMood(RoomMood.Calm);
                room.SetSign("SERVER ROOM", IglooUI.Hex("#3ad1ff"));
            }

            _game.OnStart += OnGameStart;
            _game.OnPenalty += (s, why) => { room?.Flash(); _sfx.PlayAt(_sfx.flashSting, _sfx.Focus, 0.6f); };
            _game.OnBonus += s => { };
            _game.OnDoor += OnDoor;
            _game.OnWin += OnWin;
            _game.OnLose += OnLose;
            _game.OnStory += OnStory;
            _game.OnChanged += () =>
            {
                _mirrorsDirty = true;
                room?.SetKeypad(_game.Keypad.Entry, _game.Keypad.State);
                if (_game.Inbox.ReplyArrived && !_replyHandled) { _replyHandled = true; _inbox.ReplyArrived(); }
            };
            _panels.Opened += app => _sfx.Focus = _panels.CurrentBearing;

            StartAmbience();
            _panels.Open(new IntroApp(this, () => { _audio.SetMuted(false); _game.Start(); }), 0f);
        }

        bool _replyHandled;
        bool _signPaused;

        // ------------------------------------------------------------ clicking things in the room

        void Clicked(string id)
        {
            bool usable = (_game.Started && !_game.Over) || id == "clock";
            if (!usable) return;
            float b = _bearing.TryGetValue(id, out var bb) ? bb : 0f;
            _sfx.Focus = b;
            _sfx.PlayAt(_sfx.open, b, 0.8f);
            if (id == "alexPC" || id == "samPC") _sfx.PlayAt(_sfx.keyboard, b, 0.7f);
            else if (id == "rack" || id == "printer" || id == "phone") _sfx.PlayAt(_sfx.mouse, b, 0.6f);
            if (id == "phone") AnswerPhone();
            var app = AppFor(id);
            if (app != null) _panels.Open(app, b);
        }

        IglooApp AppFor(string id) => id switch
        {
            "alexPC" => _inbox,
            "samPC" => _lock,
            "whiteboard" => _whiteboard,
            "wheel" => _wheel,
            "photo" => _photo,
            "cert" => _cert,
            "phone" => _phone,
            "keypad" or "door" => _game.DoorOpen ? _kill : _keypad,
            "rack" => _rack,
            "notice" => _notice,
            "tv" => _tv,
            "printer" => _printer,
            "usb" => _game.Usb == UsbChoice.None ? _usb : null,
            "clock" => _menu,
            _ => null,
        };

        // ------------------------------------------------------------ game events

        void OnGameStart()
        {
            _panels.Close();
            _music.Begin();
            room?.SetMood(RoomMood.Lockdown);
            _sfx.PlayAt(_sfx.alarm, 0f, 0.9f);
            _audio.Speak(assets.Voice("pa_start"), VoiceStyle.PA, null, () =>
            {
                if (!_game.Over && !_heard.Contains("alex1")) Ring("alex1", 8, null);
            });
        }

        void OnDoor()
        {
            _sfx.PlayAt(_sfx.good, 0f);
            _sfx.PlayAt(_sfx.door, 0f, 1f);
            room?.SetMood(RoomMood.DoorOpen);
            room?.SetSign("DOOR OPEN", IglooUI.Hex("#ffb020"));
            SetLabel("door", "Server room: kill switch");
            SetLabel("keypad", "Server room: kill switch");
            After(2.5f, () => { if (!_game.Over) _audio.Speak(assets.Voice("evil_door"), VoiceStyle.Evil, Bearing("rack")); });
            After(2.6f, () => { if (!_game.Over) _panels.Open(_kill, 0f); });
        }

        void OnWin()
        {
            _sfx.PlayAt(_sfx.winSting, 0f);
            _music.Resolve(true);
            _audio.StopVoice();
            StopRing();
            room?.SetMood(RoomMood.Won);
            room?.SetSign("ATTACK STOPPED", IglooUI.Hex("#30ff70"));
            After(1.5f, () => _audio.Speak(assets.Voice("pa_win"), VoiceStyle.PA));
            After(1.8f, () => _panels.Open(new WinApp(this), 305f));
        }

        void OnLose()
        {
            _sfx.PlayAt(_sfx.loseSting, 0f);
            _music.Resolve(false);
            _audio.StopVoice();
            StopRing();
            room?.SetMood(RoomMood.Lost);
            room?.SetSign("ENCRYPTED", IglooUI.Hex("#ff3030"));
            ShowRansom();
            After(0.8f, () => _audio.Speak(assets.Voice("evil_lose"), VoiceStyle.Evil, Bearing("rack")));
            _panels.Open(new LoseApp(this), 0f);
        }

        void OnStory(string id)
        {
            switch (id)
            {
                case "evil1":
                case "evil2":
                    _audio.Speak(assets.Voice(id), VoiceStyle.Evil, Bearing("rack"));
                    break;
                case "pa_warn":
                    _audio.Speak(assets.Voice(id), VoiceStyle.PA);
                    break;
                case "alex2":
                    if (!_messages.Contains("alex2")) _messages.Add("alex2");
                    Ring("alex2", 3, () => { if (!_game.Over) PlayMessage("alex2"); });
                    _phone.Changed();
                    break;
            }
        }

        void ShowRansom()
        {
            if (_ransomShown || room == null) return;
            _ransomShown = true;
            foreach (var screen in new[] { room.alexScreen, room.samScreen })
            {
                if (screen == null) continue;
                _inbox.Unmount(screen);
                _lock.Unmount(screen);
                for (int i = screen.childCount - 1; i >= 0; i--) Destroy(screen.GetChild(i).gameObject);
                RansomScreen.Build(screen, screen.rect.width, screen.rect.height);
            }
        }

        // ------------------------------------------------------------ phone

        void Ring(string forId, int rings, Action unanswered)
        {
            _ringingFor = forId;
            _ringsLeft = rings;
            _ringDone = unanswered;
            _nextRing = Time.time;
        }

        void StopRing()
        {
            _ringingFor = null;
            _ringsLeft = 0;
            _ringDone = null;
            if (_ringSrc != null && _ringSrc.isPlaying) _ringSrc.Stop();
        }

        void AnswerPhone()
        {
            if (_ringingFor == null) return;
            string id = _ringingFor;
            StopRing();
            if (id == "alex2") PlayMessage("alex2");
        }

        void UpdateRing()
        {
            if (_ringingFor == null || _game.Paused) return;
            if (Time.time < _nextRing) return;
            if (_ringsLeft <= 0)
            {
                var done = _ringDone;
                StopRing();
                done?.Invoke();
                return;
            }
            _ringsLeft--;
            _ringSrc = _audio.Play(_sfx.ring, Bearing("phone"), IglooBus.Effects, 0.9f);
            _nextRing = Time.time + _sfx.ring.length;
        }

        public bool IsPlayingMessage(string id) => _playing == id && _audio.IsSpeaking && _audio.SpeakingId == id;

        public void PlayMessage(string id)
        {
            _audio.StopVoice();
            _heard.Add(id);
            _playing = id;
            _audio.Speak(assets.Voice(id), VoiceStyle.Phone, Bearing("phone"), () => { if (_playing == id) _playing = null; _phone.Changed(); });
            _phone.Changed();
        }

        public void StopMessage()
        {
            _audio.StopVoice();
            _playing = null;
        }

        public bool MessageHeard(string id) => _heard.Contains(id);

        // ------------------------------------------------------------ host hooks

        public void Restart()
        {
            var s = SceneManager.GetActiveScene();
            SceneManager.LoadScene(s.buildIndex >= 0 ? s.path : s.name);
        }

        public void SetWheel(int shift) => room?.SetWheel(shift);

        public void OnUsbChosen(UsbChoice choice)
        {
            room?.SetUsb(false);
            if (_objects.TryGetValue("usb", out var o)) o.gameObject.SetActive(false);
            if (choice == UsbChoice.Plugged)
            {
                _sfx.Play(_sfx.usbPlug);
                After(0.6f, () => _sfx.Play(_sfx.error));
            }
            else _sfx.Play(_sfx.good);
        }

        // ------------------------------------------------------------ facilitator hooks

        public void Pause() => _game.Paused = !_game.Paused;
        public bool IsPaused => _game.Paused;
        public void AddTime() => _game.FacilitatorAddTime(LockdownData.AddTimeSeconds);
        public string SkipLabel => _game.NextStep() is string s ? "Skip: " + s : null;
        public void Skip()
        {
            _game.SkipStep();
            _lock.Changed();
            _inbox.Changed();
        }
        public string Answers() => _game.AnswersText();
        public string Progress() => _game.ProgressText();
        public string Status() => !_game.Started ? $"Not started ({Draw.Fmt(_game.Total)})" : _game.Over ? (_game.Won ? "Won" : "Out of time") : $"Time left {Draw.Fmt(_game.Left)}";

        // ------------------------------------------------------------ frame

        void Update()
        {
            float dt = Time.deltaTime;
            _game.Tick(dt);
            for (int i = 0; i < _later.Count; i++)
            {
                if (Time.time < _later[i].at) continue;
                var a = _later[i].act;
                _later.RemoveAt(i--);
                a();
            }
            UpdateRing();

            bool running = _game.Started && !_game.Over && !_game.Paused;
            if (_game.Started && !_game.Over && _game.Paused != _signPaused)
            {
                _signPaused = _game.Paused;
                if (_signPaused) room?.SetSign("PAUSED", IglooUI.Hex("#ffb020"));
                else if (_game.DoorOpen) room?.SetSign("DOOR OPEN", IglooUI.Hex("#ffb020"));
                _lastSec = -1; // redraw the countdown on resume
            }
            if (running)
            {
                int sec = Mathf.CeilToInt(_game.Left);
                if (sec != _lastSec && !_game.DoorOpen)
                {
                    _lastSec = sec;
                    bool amber = sec <= 60 && sec % 2 == 1;
                    room?.SetSign($"LOCKDOWN {sec / 60}:{sec % 60:00}", IglooUI.Hex(amber ? "#ffb020" : "#ff3030"));
                    if (sec <= 60) _sfx.PlayAt(_sfx.tick, 0f, 0.8f);
                }
                _alarmT += dt;
                if (_alarmT > (_game.Left <= 60 ? 6f : 14f))
                {
                    _alarmT = 0;
                    _sfx.PlayAt(_game.Left <= 60 ? _sfx.alarmUrgent : _sfx.alarm, 0f, 0.55f);
                }
            }
            if (_music.Playing && !_game.Over)
                _music.intensity = Mathf.Clamp01(0.1f + 0.9f * _game.Encrypted + (_game.DoorOpen ? 0.1f : 0f));

            // Ambience: clock ticks, server fans louder once the door opens, cars passing in the rain.
            _clockT += dt;
            if (_clockT >= 1f)
            {
                _clockT -= 1f;
                _audio.Play(_sfx.clock, Bearing("clock"), IglooBus.Ambience, 0.35f);
            }
            if (_fans != null) _audio.SetVolume(_fans, _game.DoorOpen ? 0.9f : 0.18f);
            if (Time.time > _carAt)
            {
                _carAt = Time.time + UnityEngine.Random.Range(18f, 40f);
                _audio.Play(_sfx.car, Bearing("window") + UnityEngine.Random.Range(-15f, 15f), IglooBus.Ambience, 0.45f, UnityEngine.Random.Range(0.85f, 1.1f));
            }

            _mirrorT += dt;
            if (_mirrorsDirty && _mirrorT > 0.3f && !_ransomShown)
            {
                _mirrorT = 0;
                _mirrorsDirty = false;
                _inbox.RefreshMirrors();
                _lock.RefreshMirrors();
            }
        }

        void StartAmbience()
        {
            _audio.LoopAllRound(_sfx.roomTone, IglooBus.Ambience, 0.6f);
            _audio.Loop(_sfx.airCon, 0f, IglooBus.Ambience, 0.25f, 45f, 90f);
            _audio.Loop(_sfx.airCon, 180f, IglooBus.Ambience, 0.25f, 45f, 90f);
            _audio.Loop(_sfx.rain, Bearing("window"), IglooBus.Ambience, 0.16f, 5f, 50f);
            _fans = _audio.Loop(_sfx.fans, 0f, IglooBus.Ambience, 0.18f, 0f, 40f);
            _carAt = Time.time + 6f;
        }

        float Bearing(string id) => _bearing.TryGetValue(id, out var b) ? b : 0f;

        void SetLabel(string id, string label)
        {
            if (_objects.TryGetValue(id, out var o) && o.TryGetComponent<IglooClickable>(out var c)) c.hoverLabel = label;
        }

        void After(float seconds, Action act) => _later.Add((Time.time + seconds, act));
    }
}
