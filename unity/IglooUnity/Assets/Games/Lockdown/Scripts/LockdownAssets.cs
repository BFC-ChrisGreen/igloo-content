using IglooCore;
using UnityEngine;

namespace Igloo.Lockdown
{
    /// <summary>Textures and voice clips for Lockdown. Filled in by the scene builder (Igloo > Lockdown > Build scene).</summary>
    public sealed class LockdownAssets : ScriptableObject
    {
        public Texture2D logo;
        public Texture2D whiteboard, photo, cert, notice, printout, usbLabel, posterClick, posterLock, doorSign, sticky, binders, keyboard;
        public VoiceLine[] voices;

        public VoiceLine Voice(string id)
        {
            if (voices != null) foreach (var v in voices) if (v != null && v.id == id) return v;
            return new VoiceLine { id = id, who = LockdownData.VoiceWho(id), text = LockdownData.VoiceText(id) };
        }
    }

    /// <summary>What the screens need from the running game.</summary>
    public interface ILockdownHost
    {
        LockdownGame Game { get; }
        LockdownAssets Assets { get; }
        LockdownSounds Sfx { get; }
        /// <summary>Voicemail ids available on the phone, oldest first.</summary>
        System.Collections.Generic.IReadOnlyList<string> Messages { get; }
        bool IsPlayingMessage(string id);
        void PlayMessage(string id);
        void StopMessage();
        bool MessageHeard(string id);
        void Restart();
        void SetWheel(int shift);
        void OnUsbChosen(UsbChoice choice);
    }
}
