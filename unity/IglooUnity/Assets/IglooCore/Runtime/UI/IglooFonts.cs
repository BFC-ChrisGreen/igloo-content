using TMPro;
using UnityEngine;

namespace IglooCore
{
    /// <summary>Font set used by IglooUI. Lives at Resources/IglooFonts (made by Igloo > Setup).</summary>
    public sealed class IglooFonts : ScriptableObject
    {
        public TMP_FontAsset ui;
        public TMP_FontAsset mono;
        public TMP_FontAsset monoBold;
        public TMP_FontAsset hand;
    }
}
