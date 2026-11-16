using IglooCore;
using TMPro;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;

namespace Igloo.Lockdown
{

    public enum RoomMood { Calm, Lockdown, DoorOpen, Won, Lost }

    /// <summary>
    /// The room's moving parts and lighting moods. Built by the scene builder, driven by the director.
    /// Calm: cold daylight + fluorescents. Lockdown: lights down, red beacon sweeping. Door open: amber spill and fans.
    /// Won: calm white light, green sign. Lost: near dark, screens red.
    /// </summary>
    public sealed class LockdownRoom : MonoBehaviour
    {
        [Header("Lights")]
        public Light[] ceilingLights;
        public Renderer[] ceilingPanels;
        public Light windowLight;
        public Light[] beaconLights;
        public Transform beaconRotor;
        public Renderer beaconLens;
        public Light alarmLight;
        public Light serverRoomLight;
        public Light[] screenGlows;
        public Light deskLamp;
        public Volume volume;

        [Header("Door")]
        public Transform doorHinge;
        public float doorOpenAngle = -100f;

        [Header("Displays")]
        public TextMeshProUGUI signText;
        public RectTransform keypadFace;
        public RectTransform wheelFace;
        public RectTransform alexScreen, samScreen, tvScreen, rackScreen;
        public Transform clockHour, clockMinute, clockSecond;
        public GameObject usb;
        public Renderer usbLed;
        public Renderer killSwitchGlow;
        public Renderer[] rackLeds;

        public RoomMood Mood { get; private set; } = RoomMood.Calm;

        float[] _ceilingBase;
        float _windowBase, _serverBase, _lampBase;
        float _door, _flash, _t, _flicker;
        float _lightK = 1f;
        MaterialPropertyBlock _mpb;
        ColorAdjustments _colour;
        static readonly int Emission = Shader.PropertyToID("_EmissionColor");

        void Awake()
        {
            _mpb = new MaterialPropertyBlock();
            _ceilingBase = new float[ceilingLights?.Length ?? 0];
            for (int i = 0; i < _ceilingBase.Length; i++) _ceilingBase[i] = ceilingLights[i].intensity;
            _windowBase = windowLight != null ? windowLight.intensity : 0;
            _serverBase = serverRoomLight != null ? serverRoomLight.intensity : 0;
            _lampBase = deskLamp != null ? deskLamp.intensity : 0;
            if (volume != null && volume.profile != null) volume.profile.TryGet(out _colour);
            SetKeypad("", "");
            DynamicGI.UpdateEnvironment();
        }

        public void SetMood(RoomMood m) => Mood = m;

        /// <summary>Red flash for penalties.</summary>
        public void Flash() => _flash = 1f;

        public void SetSign(string text, Color colour)
        {
            if (signText == null) return;
            signText.text = text;
            signText.color = colour;
        }

        public void SetKeypad(string entry, string state)
        {
            if (keypadFace == null) return;
            var t = keypadFace.GetComponentInChildren<TextMeshProUGUI>();
            if (t == null) return;
            t.text = state == "bad" ? "DENIED" : state == "ok" ? "OPEN" : string.Join(" ", entry.PadRight(3, '_').ToCharArray());
            t.color = IglooUI.Hex(state == "ok" ? "#5dff8a" : state == "bad" ? "#ff4d4d" : "#9dffb0");
        }

        public void SetWheel(int shift)
        {
            if (wheelFace == null) return;
            for (int i = wheelFace.childCount - 1; i >= 0; i--) Destroy(wheelFace.GetChild(i).gameObject);
            CipherWheel.Build(wheelFace, 0, 0, wheelFace.rect.width, shift);
        }

        public void SetUsb(bool visible)
        {
            if (usb != null) usb.SetActive(visible);
        }

        void Update()
        {
            float dt = Time.deltaTime;
            _t += dt;
            _flash = Mathf.Max(0, _flash - dt * 2.5f);
            bool won = Mood == RoomMood.Won, lost = Mood == RoomMood.Lost;
            bool alarm = Mood == RoomMood.Lockdown || Mood == RoomMood.DoorOpen;

            // Overall light level, eased.
            float target = won ? 1.1f : lost ? 0.25f : alarm ? 0.7f : 1f;
            _lightK = Mathf.MoveTowards(_lightK, target, dt * 0.6f);

            // Fluorescents: occasional flicker on one tube while the attack is on.
            if (alarm && Random.value < dt * 0.25f) _flicker = 0.35f;
            _flicker = Mathf.Max(0, _flicker - dt);
            for (int i = 0; i < _ceilingBase.Length; i++)
            {
                float k = _lightK;
                if (i == 1 && _flicker > 0) k *= Mathf.PerlinNoise(_t * 40f, 3f) > 0.5f ? 1f : 0.15f;
                ceilingLights[i].intensity = _ceilingBase[i] * k;
            }
            if (ceilingPanels != null)
                for (int i = 0; i < ceilingPanels.Length; i++)
                {
                    float k = _lightK * ((i == 1 && _flicker > 0 && Mathf.PerlinNoise(_t * 40f, 3f) <= 0.5f) ? 0.15f : 1f);
                    SetEmission(ceilingPanels[i], new Color(1f, 0.96f, 0.9f) * (2.6f * k));
                }
            if (windowLight != null) windowLight.intensity = _windowBase * (lost ? 0.5f : 1f);
            if (deskLamp != null) deskLamp.intensity = _lampBase * (lost ? 0.3f : 1f);

            // Beacon: two spots back to back spinning, lens pulsing. Green and still when won.
            if (beaconRotor != null) beaconRotor.Rotate(0f, (alarm || lost ? 220f : 0f) * dt, 0f, Space.Self);
            float pulse = Mathf.Max(0, Mathf.Sin(_t * 4.2f));
            var beaconCol = won ? new Color(0.2f, 1f, 0.45f) : new Color(1f, 0.12f, 0.06f);
            if (beaconLights != null)
                foreach (var L in beaconLights)
                {
                    L.color = beaconCol;
                    L.intensity = won ? 0f : alarm || lost ? 9f : 0f;
                }
            SetEmission(beaconLens, beaconCol * (won ? 3f : alarm || lost ? 1.5f + 3f * pulse : 0.2f));
            if (alarmLight != null)
            {
                alarmLight.color = won ? new Color(0.2f, 1f, 0.45f) : new Color(1f, 0.16f, 0.1f);
                alarmLight.intensity = won ? 1.2f : lost ? 4f : alarm ? 2.5f * pulse * pulse : 0f;
            }

            // Door swings open over about two seconds; amber light spills out.
            bool open = Mood == RoomMood.DoorOpen || won;
            _door = Mathf.MoveTowards(_door, open ? 1f : 0f, dt * 0.45f);
            if (doorHinge != null) doorHinge.localRotation = Quaternion.Euler(0f, doorOpenAngle * (1f - Mathf.Pow(1f - _door, 3f)), 0f);
            if (serverRoomLight != null) serverRoomLight.intensity = _serverBase * (0.15f + 0.85f * _door) * (lost ? 0.4f : 1f);

            SetEmission(killSwitchGlow, (won ? new Color(0.2f, 1f, 0.4f) : new Color(1f, 0.2f, 0.2f)) * (won ? 2f : 0.8f + pulse * 1.5f));
            if (usbLed != null) usbLed.enabled = Mathf.Sin(_t * 5f) > 0;
            if (rackLeds != null)
                for (int i = 0; i < rackLeds.Length; i++)
                    if (rackLeds[i] != null) rackLeds[i].enabled = Mathf.PerlinNoise(i * 7.3f, _t * (2f + i % 3)) > 0.35f;

            if (screenGlows != null)
                foreach (var g in screenGlows)
                {
                    if (g == null) continue;
                    g.color = lost ? new Color(1f, 0.15f, 0.1f) : new Color(0.55f, 0.75f, 1f);
                }

            // Penalty flash: the whole picture dips towards red.
            if (_colour != null)
            {
                _colour.colorFilter.value = Color.Lerp(Color.white, new Color(1f, 0.45f, 0.45f), _flash);
                _colour.postExposure.value = Mathf.Lerp(0.35f, 0.75f, _flash);
            }

            UpdateClock();
        }

        void UpdateClock()
        {
            var now = System.DateTime.Now;
            float s = now.Second, m = now.Minute + s / 60f, h = now.Hour % 12 + m / 60f;
            if (clockSecond != null) clockSecond.localRotation = Quaternion.Euler(0, 0, -s * 6f);
            if (clockMinute != null) clockMinute.localRotation = Quaternion.Euler(0, 0, -m * 6f);
            if (clockHour != null) clockHour.localRotation = Quaternion.Euler(0, 0, -h * 30f);
        }

        void SetEmission(Renderer r, Color c)
        {
            if (r == null) return;
            r.GetPropertyBlock(_mpb);
            _mpb.SetColor(Emission, c);
            r.SetPropertyBlock(_mpb);
        }
    }
}
