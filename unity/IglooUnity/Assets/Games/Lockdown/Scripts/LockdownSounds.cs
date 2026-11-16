using IglooCore;
using UnityEngine;
using S = IglooCore.IglooSynth;

namespace Igloo.Lockdown
{
    /// <summary>
    /// Every Lockdown sound effect and ambience loop, synthesised once at start-up (placeholders until recorded
    /// CC0 sounds replace them). Bearings come from the room so effects play from where they happen.
    /// </summary>
    public sealed class LockdownSounds
    {
        public AudioClip click, key, good, error, open, door, ring, alarm, alarmUrgent, tick, usbPlug, winSting, loseSting, flashSting, car, keyboard, mouse;
        public AudioClip roomTone, airCon, fans, rain, clock;

        /// <summary>Bearing that UI sounds come from (the open panel). Set by the director.</summary>
        public float Focus;

        /// <summary>Play an effect from the open panel's direction.</summary>
        public void Play(AudioClip clip, float volume = 1f) => IglooAudio.Instance?.Play(clip, Focus, IglooBus.Effects, volume);

        /// <summary>Play an effect from a bearing.</summary>
        public void PlayAt(AudioClip clip, float bearing, float volume = 1f, float pitch = 1f) => IglooAudio.Instance?.Play(clip, bearing, IglooBus.Effects, volume, pitch);

        public LockdownSounds()
        {
            click = S.Clip("click", S.Mix(S.Env(S.HighPass(S.White(0.03f, 1), 2500), 0.001f, 8), S.Env(S.Tone(0.04f, 1800, 900), 0.001f, 6), 0, 0.3f), true, 0.5f);
            key = S.Clip("key", S.Env(S.BandPass(S.White(0.05f, 2), 3200, 1.2f), 0.001f, 9), true, 0.55f);
            good = S.Clip("good", S.Mix(S.Env(S.Tone(0.22f, 659.25f, 659.25f, S.Wave.Triangle), 0.005f, 4),
                S.Env(S.Tone(0.4f, 987.77f, 987.77f, S.Wave.Triangle), 0.005f, 4), 0.11f), true, 0.7f);
            error = S.Clip("error", S.Drive(S.Mix(S.Env(S.Tone(0.32f, 180, 120, S.Wave.Square), 0.005f, 3),
                S.Env(S.Tone(0.32f, 186, 123, S.Wave.Saw), 0.005f, 3), 0, 0.8f), 1.6f), true, 0.85f);
            flashSting = S.Clip("sting", S.Drive(S.Mix(S.Env(S.LowPass(S.White(0.6f, 3), 900), 0.002f, 4),
                S.Env(S.Tone(0.6f, 90, 45), 0.002f, 3)), 2f), true, 0.9f);
            open = S.Clip("open", S.Mix(S.Env(S.BandPass(S.Pink(0.25f, 4), 1200, 0.7f), 0.03f, 5), S.Env(S.Tone(0.08f, 520, 780), 0.003f, 6), 0.02f, 0.4f), true, 0.5f);
            door = Door();
            ring = Ring();
            alarm = Alarm(false);
            alarmUrgent = Alarm(true);
            tick = S.Clip("tick", S.Env(S.BandPass(S.White(0.035f, 5), 4200, 3f), 0.0005f, 10), true, 0.6f);
            usbPlug = S.Clip("usb", S.Mix(S.Env(S.Tone(0.12f, 880), 0.003f, 4), S.Env(S.Tone(0.2f, 1318.5f), 0.003f, 4), 0.1f), true, 0.6f);
            winSting = Arpeggio(new[] { 523.25f, 659.25f, 783.99f, 1046.5f }, 0.12f, 1.4f);
            loseSting = Arpeggio(new[] { 392f, 311.13f, 261.63f, 196f }, 0.28f, 2.2f);
            car = Car();
            keyboard = Keyboard();
            mouse = S.Clip("mouse", S.Mix(S.Env(S.BandPass(S.White(0.025f, 9), 2400, 2), 0.0005f, 9), S.Env(S.BandPass(S.White(0.025f, 10), 2000, 2), 0.0005f, 9), 0.09f), true, 0.5f);

            roomTone = S.Clip("room tone", S.Loopable(S.LowPass(S.Brown(8.5f, 11), 220), 0.5f), true, 0.5f);
            airCon = AirCon();
            fans = Fans();
            rain = Rain();
            clock = S.Clip("clock tick", S.Mix(S.Silence(1f), S.Env(S.BandPass(S.White(0.03f, 12), 3000, 4), 0.0005f, 12)), true, 0.5f);
        }

        static AudioClip Door()
        {
            // Lock clunk, a hiss as the seal breaks, then the motor.
            var b = S.Env(S.LowPass(S.White(0.25f, 20), 600), 0.002f, 6);
            b = S.Mix(b, S.Env(S.Tone(0.25f, 70, 40), 0.002f, 5), 0, 1.2f);
            b = S.Mix(b, S.Env(S.HighPass(S.Pink(1.2f, 21), 3000), 0.15f, 3), 0.2f, 0.5f);
            b = S.Mix(b, S.Env(S.LowPass(S.Tone(2.2f, 55, 48, S.Wave.Saw), 300), 0.3f, 2), 0.3f, 0.6f);
            return S.Clip("door", S.Drive(b, 1.3f), true, 0.95f);
        }

        static AudioClip Ring()
        {
            // UK-style double ring: 0.4 s on, 0.2 off, 0.4 on, then 2 s gap. One cycle per clip.
            var b = S.Silence(3f);
            foreach (var at in new[] { 0f, 0.6f })
            {
                var r = S.Mix(S.Tone(0.4f, 400), S.Tone(0.4f, 450));
                var trem = S.Tone(0.4f, 20, 20, S.Wave.Square);
                for (int i = 0; i < r.Length; i++) r[i] *= 0.6f + 0.4f * trem[i];
                S.FadeEdges(r, 0.01f);
                b = S.Mix(b, r, at);
            }
            return S.Clip("ring", b, true, 0.8f);
        }

        static AudioClip Alarm(bool urgent)
        {
            var b = S.Silence(urgent ? 1.6f : 2.4f);
            float step = urgent ? 0.2f : 0.35f;
            for (int i = 0; i < 4; i++)
            {
                var beep = S.Mix(S.Tone(step * 0.9f, i % 2 == 0 ? 960 : 760, 0, S.Wave.Square), S.Tone(step * 0.9f, i % 2 == 0 ? 1920 : 1520), 0, 0.3f);
                S.FadeEdges(beep, 0.01f);
                b = S.Mix(b, S.LowPass(beep, 4000), i * step);
            }
            return S.Clip(urgent ? "alarm urgent" : "alarm", b, true, 0.7f);
        }

        static AudioClip Arpeggio(float[] notes, float step, float tail)
        {
            var b = S.Silence(notes.Length * step + tail);
            for (int i = 0; i < notes.Length; i++)
            {
                var n = S.Mix(S.Tone(tail, notes[i], notes[i], S.Wave.Triangle), S.Tone(tail, notes[i] * 2), 0, 0.2f);
                b = S.Mix(b, S.Env(n, 0.005f, 4), i * step);
            }
            return S.Clip("arp", b, true, 0.8f);
        }

        static AudioClip Car()
        {
            // Tyres on a wet road: filtered noise swelling up and away, with a low engine hum.
            float dur = 4.5f;
            var b = S.BandPass(S.Pink(dur, 30), 900, 0.6f);
            var hum = S.LowPass(S.Tone(dur, 70, 55, S.Wave.Saw), 200);
            b = S.Mix(b, hum, 0, 0.5f);
            for (int i = 0; i < b.Length; i++)
            {
                float t = (float)i / b.Length;
                b[i] *= Mathf.Exp(-Mathf.Pow((t - 0.45f) / 0.22f, 2));
            }
            return S.Clip("car", b, true, 0.8f);
        }

        static AudioClip Keyboard()
        {
            var b = S.Silence(0.9f);
            var r = new System.Random(40);
            float t = 0;
            for (int i = 0; i < 7; i++)
            {
                b = S.Mix(b, S.Env(S.BandPass(S.White(0.04f, 40 + i), 2600 + (float)r.NextDouble() * 1200, 1.4f), 0.0005f, 9), t, 0.7f + 0.3f * (float)r.NextDouble());
                t += 0.07f + (float)r.NextDouble() * 0.07f;
            }
            return S.Clip("keyboard", b, true, 0.6f);
        }

        static AudioClip AirCon()
        {
            var b = S.LowPass(S.Pink(8.5f, 50), 900);
            b = S.Mix(b, S.Tone(8.5f, 50), 0, 0.06f);
            b = S.Mix(b, S.Tone(8.5f, 100), 0, 0.04f);
            b = S.Mix(b, S.Tone(8.5f, 150), 0, 0.02f);
            return S.Clip("air con", S.Loopable(b, 0.5f), true, 0.5f);
        }

        static AudioClip Fans()
        {
            var b = S.BandPass(S.Pink(8.5f, 60), 700, 0.5f);
            b = S.Mix(b, S.HighPass(S.White(8.5f, 61), 5000), 0, 0.08f);
            b = S.Mix(b, S.Tone(8.5f, 120), 0, 0.05f);
            b = S.Mix(b, S.Tone(8.5f, 3170), 0, 0.006f); // fan whine
            return S.Clip("server fans", S.Loopable(b, 0.5f), true, 0.6f);
        }

        static AudioClip Rain()
        {
            // Steady hiss plus random drips on the glass.
            var b = S.LowPass(S.HighPass(S.Pink(10.5f, 70), 300), 3200); // softened: rain heard through glass
            var r = new System.Random(71);
            for (int i = 0; i < 380; i++)
            {
                float at = (float)r.NextDouble() * 10.2f;
                var drop = S.Env(S.BandPass(S.White(0.02f, 100 + i), 2000 + (float)r.NextDouble() * 5000, 4), 0.0005f, 10);
                b = S.Mix(b, drop, at, 0.08f + 0.25f * (float)r.NextDouble());
            }
            return S.Clip("rain", S.Loopable(b, 0.5f), true, 0.55f);
        }
    }
}
